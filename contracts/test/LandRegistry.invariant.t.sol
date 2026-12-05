// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {LandRegistry} from "../src/LandRegistry.sol";
import {Test} from "forge-std/Test.sol";

/// @dev Drives the registry through random sequences of registrations, transfers, approvals and cancellations.
contract RegistryHandler is Test {
    LandRegistry internal immutable REGISTRY;
    address internal immutable REGISTRAR;
    address internal immutable REGISTRAR_2;
    address internal immutable CONVEYANCER;

    bytes32[] public parcels;
    uint256 public completedTransfers;
    uint256 internal nonce;

    constructor(LandRegistry registry, address registrar, address registrar2, address conveyancer) {
        REGISTRY = registry;
        REGISTRAR = registrar;
        REGISTRAR_2 = registrar2;
        CONVEYANCER = conveyancer;
    }

    function parcelsLength() external view returns (uint256) {
        return parcels.length;
    }

    function register(uint256 seed) external {
        bytes32 parcelId = keccak256(abi.encode("parcel", seed % 64));
        if (REGISTRY.isRegistered(parcelId)) return;
        vm.prank(REGISTRAR);
        REGISTRY.registerParcel(
            parcelId, keccak256(abi.encode("owner", seed)), keccak256(abi.encode("meta", seed))
        );
        parcels.push(parcelId);
    }

    function initiate(uint256 parcelSeed, uint256 ownerSeed) external {
        if (parcels.length == 0) return;
        bytes32 parcelId = parcels[parcelSeed % parcels.length];
        LandRegistry.Parcel memory parcel = REGISTRY.getParcel(parcelId);
        bytes32 toRef = keccak256(abi.encode("owner", ownerSeed));
        if (parcel.pendingTransferId != 0 || toRef == parcel.ownerRef) return;

        bytes32 deed = keccak256(abi.encode("deed", ++nonce));
        bytes32 deedType = REGISTRY.DOC_TYPE_DEED();
        vm.startPrank(CONVEYANCER);
        REGISTRY.anchorDocument(parcelId, deed, deedType);
        REGISTRY.initiateTransfer(parcelId, toRef, deed);
        vm.stopPrank();
    }

    function approve(uint256 transferSeed, bool useSecondRegistrar) external {
        uint256 count = REGISTRY.transferCount();
        if (count == 0) return;
        uint256 transferId = (transferSeed % count) + 1;
        address approver = useSecondRegistrar ? REGISTRAR_2 : REGISTRAR;
        if (REGISTRY.getTransfer(transferId).status != LandRegistry.TransferStatus.Pending) return;
        if (REGISTRY.hasApproved(transferId, approver)) return;

        vm.prank(approver);
        REGISTRY.approveTransfer(transferId);
        if (REGISTRY.getTransfer(transferId).status == LandRegistry.TransferStatus.Completed) {
            ++completedTransfers;
        }
    }

    function cancel(uint256 transferSeed) external {
        uint256 count = REGISTRY.transferCount();
        if (count == 0) return;
        uint256 transferId = (transferSeed % count) + 1;
        if (REGISTRY.getTransfer(transferId).status != LandRegistry.TransferStatus.Pending) return;
        vm.prank(REGISTRAR);
        REGISTRY.cancelTransfer(transferId, "INVARIANT");
    }
}

contract LandRegistryInvariantTest is Test {
    LandRegistry internal registry;
    RegistryHandler internal handler;

    function setUp() public {
        address admin = makeAddr("admin");
        address registrar = makeAddr("registrar");
        address registrar2 = makeAddr("registrar2");
        address conveyancer = makeAddr("conveyancer");

        registry = new LandRegistry(admin, 2);
        vm.startPrank(admin);
        registry.grantRole(registry.REGISTRAR_ROLE(), registrar);
        registry.grantRole(registry.REGISTRAR_ROLE(), registrar2);
        registry.grantRole(registry.CONVEYANCER_ROLE(), conveyancer);
        vm.stopPrank();

        handler = new RegistryHandler(registry, registrar, registrar2, conveyancer);
        targetContract(address(handler));
    }

    /// @dev A parcel's pending pointer always names a pending transfer of that same parcel.
    function invariant_PendingPointerIsConsistent() public view {
        uint256 length = handler.parcelsLength();
        for (uint256 i = 0; i < length; ++i) {
            bytes32 parcelId = handler.parcels(i);
            uint256 pendingId = registry.getParcel(parcelId).pendingTransferId;
            if (pendingId == 0) continue;
            LandRegistry.Transfer memory transfer = registry.getTransfer(pendingId);
            assertEq(uint8(transfer.status), uint8(LandRegistry.TransferStatus.Pending));
            assertEq(transfer.parcelId, parcelId);
        }
    }

    /// @dev The per-parcel transfer counters add up to the transfers that completed.
    function invariant_TransferCountersMatchCompletions() public view {
        uint256 length = handler.parcelsLength();
        uint256 sum;
        for (uint256 i = 0; i < length; ++i) {
            sum += registry.getParcel(handler.parcels(i)).transferCount;
        }
        assertEq(sum, handler.completedTransfers());
    }

    /// @dev Every parcel the handler registered is counted exactly once.
    function invariant_ParcelCountMatches() public view {
        assertEq(registry.parcelCount(), handler.parcelsLength());
    }

    /// @dev A transfer still pending never holds as many approvals as the threshold.
    function invariant_PendingTransfersAreBelowThreshold() public view {
        uint256 count = registry.transferCount();
        for (uint256 id = 1; id <= count; ++id) {
            LandRegistry.Transfer memory transfer = registry.getTransfer(id);
            if (transfer.status == LandRegistry.TransferStatus.Pending) {
                assertLt(transfer.approvals, registry.requiredApprovals());
            }
        }
    }
}
