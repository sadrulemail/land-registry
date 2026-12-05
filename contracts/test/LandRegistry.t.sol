// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {LandRegistry} from "../src/LandRegistry.sol";
import {IAccessControl} from "@openzeppelin/contracts/access/IAccessControl.sol";
import {Pausable} from "@openzeppelin/contracts/utils/Pausable.sol";
import {Test} from "forge-std/Test.sol";

contract LandRegistryTest is Test {
    LandRegistry internal registry;

    address internal admin = makeAddr("admin");
    address internal registrar = makeAddr("registrar");
    address internal registrar2 = makeAddr("registrar2");
    address internal conveyancer = makeAddr("conveyancer");
    address internal outsider = makeAddr("outsider");

    bytes32 internal registrarRole;
    bytes32 internal conveyancerRole;

    bytes32 internal constant PARCEL = keccak256("GB-MB:MB-48213");
    bytes32 internal constant OTHER_PARCEL = keccak256("GB-MB:MB-50001");
    bytes32 internal constant OWNER_A = keccak256("party-a");
    bytes32 internal constant OWNER_B = keccak256("party-b");
    bytes32 internal constant META = keccak256("parcel-metadata-v1");
    bytes32 internal constant META_V2 = keccak256("parcel-metadata-v2");
    bytes32 internal constant DEED = keccak256("deed-2014.pdf");
    bytes32 internal constant SURVEY = keccak256("survey-2014.pdf");
    bytes32 internal constant DEED_TYPE = "DEED";
    bytes32 internal constant SURVEY_TYPE = "SURVEY";

    function setUp() public {
        registry = new LandRegistry(admin, 1);
        registrarRole = registry.REGISTRAR_ROLE();
        conveyancerRole = registry.CONVEYANCER_ROLE();

        vm.startPrank(admin);
        registry.grantRole(registrarRole, registrar);
        registry.grantRole(registrarRole, registrar2);
        registry.grantRole(conveyancerRole, conveyancer);
        vm.stopPrank();
    }

    // -- helpers ------------------------------------------------------------------------------------

    function _register() internal {
        vm.prank(registrar);
        registry.registerParcel(PARCEL, OWNER_A, META);
    }

    function _anchor(bytes32 parcelId, bytes32 docHash, bytes32 docType) internal {
        vm.prank(conveyancer);
        registry.anchorDocument(parcelId, docHash, docType);
    }

    function _initiate() internal returns (uint256 transferId) {
        vm.prank(conveyancer);
        transferId = registry.initiateTransfer(PARCEL, OWNER_B, DEED);
    }

    function _readyTransfer() internal returns (uint256) {
        _register();
        _anchor(PARCEL, DEED, DEED_TYPE);
        return _initiate();
    }

    // -- constructor & admin ------------------------------------------------------------------------

    function test_Constructor_SetsAdminAndThreshold() public view {
        assertTrue(registry.hasRole(registry.DEFAULT_ADMIN_ROLE(), admin));
        assertEq(registry.requiredApprovals(), 1);
    }

    function test_Constructor_RevertsOnZeroAdmin() public {
        vm.expectRevert(LandRegistry.ZeroAddress.selector);
        new LandRegistry(address(0), 1);
    }

    function test_Constructor_RevertsOnInvalidThreshold() public {
        vm.expectRevert(abi.encodeWithSelector(LandRegistry.InvalidRequiredApprovals.selector, uint8(0)));
        new LandRegistry(admin, 0);
        vm.expectRevert(abi.encodeWithSelector(LandRegistry.InvalidRequiredApprovals.selector, uint8(6)));
        new LandRegistry(admin, 6);
    }

    function test_SetRequiredApprovals_OnlyAdmin() public {
        vm.expectEmit(address(registry));
        emit LandRegistry.RequiredApprovalsChanged(1, 3);
        vm.prank(admin);
        registry.setRequiredApprovals(3);
        assertEq(registry.requiredApprovals(), 3);

        bytes32 adminRole = registry.DEFAULT_ADMIN_ROLE();
        vm.expectRevert(
            abi.encodeWithSelector(
                IAccessControl.AccessControlUnauthorizedAccount.selector, registrar, adminRole
            )
        );
        vm.prank(registrar);
        registry.setRequiredApprovals(2);
    }

    function test_Pause_BlocksWritesUntilUnpaused() public {
        vm.prank(admin);
        registry.pause();

        vm.expectRevert(Pausable.EnforcedPause.selector);
        _register();

        vm.prank(admin);
        registry.unpause();
        _register();
        assertTrue(registry.isRegistered(PARCEL));
    }

    function test_Pause_RevertsForNonAdmin() public {
        bytes32 adminRole = registry.DEFAULT_ADMIN_ROLE();
        vm.expectRevert(
            abi.encodeWithSelector(
                IAccessControl.AccessControlUnauthorizedAccount.selector, outsider, adminRole
            )
        );
        vm.prank(outsider);
        registry.pause();
    }

    // -- parcels ------------------------------------------------------------------------------------

    function test_RegisterParcel_StoresRecordAndEmits() public {
        vm.warp(1_700_000_000);
        vm.expectEmit(address(registry));
        emit LandRegistry.ParcelRegistered(PARCEL, OWNER_A, META, registrar);
        _register();

        LandRegistry.Parcel memory parcel = registry.getParcel(PARCEL);
        assertEq(parcel.ownerRef, OWNER_A);
        assertEq(parcel.metadataHash, META);
        assertEq(parcel.registeredAt, 1_700_000_000);
        assertEq(parcel.updatedAt, 1_700_000_000);
        assertEq(parcel.transferCount, 0);
        assertEq(parcel.pendingTransferId, 0);
        assertEq(registry.parcelCount(), 1);
        assertTrue(registry.isRegistered(PARCEL));
    }

    function test_RegisterParcel_RevertsForNonRegistrar() public {
        vm.expectRevert(
            abi.encodeWithSelector(
                IAccessControl.AccessControlUnauthorizedAccount.selector, conveyancer, registrarRole
            )
        );
        vm.prank(conveyancer);
        registry.registerParcel(PARCEL, OWNER_A, META);
    }

    function test_RegisterParcel_RevertsOnZeroReferences() public {
        vm.startPrank(registrar);
        vm.expectRevert(LandRegistry.ZeroReference.selector);
        registry.registerParcel(bytes32(0), OWNER_A, META);
        vm.expectRevert(LandRegistry.ZeroReference.selector);
        registry.registerParcel(PARCEL, bytes32(0), META);
        vm.expectRevert(LandRegistry.ZeroReference.selector);
        registry.registerParcel(PARCEL, OWNER_A, bytes32(0));
        vm.stopPrank();
    }

    function test_RegisterParcel_RevertsWhenAlreadyRegistered() public {
        _register();
        vm.expectRevert(abi.encodeWithSelector(LandRegistry.ParcelAlreadyRegistered.selector, PARCEL));
        _register();
    }

    function test_UpdateParcelMetadata_RecordsPreviousAndNew() public {
        _register();
        vm.warp(block.timestamp + 1 days);
        vm.expectEmit(address(registry));
        emit LandRegistry.ParcelMetadataUpdated(PARCEL, META, META_V2, registrar);
        vm.prank(registrar);
        registry.updateParcelMetadata(PARCEL, META_V2);

        LandRegistry.Parcel memory parcel = registry.getParcel(PARCEL);
        assertEq(parcel.metadataHash, META_V2);
        assertGt(parcel.updatedAt, parcel.registeredAt);
    }

    function test_UpdateParcelMetadata_RevertsForUnknownParcel() public {
        vm.expectRevert(abi.encodeWithSelector(LandRegistry.ParcelNotFound.selector, PARCEL));
        vm.prank(registrar);
        registry.updateParcelMetadata(PARCEL, META_V2);
    }

    // -- documents ----------------------------------------------------------------------------------

    function test_AnchorDocument_ByConveyancerAndRegistrar() public {
        _register();
        vm.expectEmit(address(registry));
        emit LandRegistry.DocumentAnchored(DEED, PARCEL, DEED_TYPE, conveyancer);
        _anchor(PARCEL, DEED, DEED_TYPE);

        vm.prank(registrar);
        registry.anchorDocument(PARCEL, SURVEY, SURVEY_TYPE);

        LandRegistry.DocumentRecord memory deed = registry.getDocument(DEED);
        assertEq(deed.parcelId, PARCEL);
        assertEq(deed.docType, DEED_TYPE);
        assertEq(deed.recordedBy, conveyancer);
        assertEq(deed.recordedAt, block.timestamp);
        assertEq(registry.getDocument(SURVEY).recordedBy, registrar);
    }

    function test_AnchorDocument_UnknownHashReadsAsEmpty() public view {
        assertEq(registry.getDocument(DEED).recordedAt, 0);
    }

    function test_AnchorDocument_RevertsForOutsider() public {
        _register();
        vm.expectRevert(abi.encodeWithSelector(LandRegistry.NotAuthorisedToAnchor.selector, outsider));
        vm.prank(outsider);
        registry.anchorDocument(PARCEL, DEED, DEED_TYPE);
    }

    function test_AnchorDocument_RevertsForUnknownParcel() public {
        vm.expectRevert(abi.encodeWithSelector(LandRegistry.ParcelNotFound.selector, PARCEL));
        _anchor(PARCEL, DEED, DEED_TYPE);
    }

    function test_AnchorDocument_RevertsWhenAlreadyAnchored() public {
        _register();
        _anchor(PARCEL, DEED, DEED_TYPE);
        vm.expectRevert(abi.encodeWithSelector(LandRegistry.DocumentAlreadyAnchored.selector, DEED));
        _anchor(PARCEL, DEED, DEED_TYPE);
    }

    function test_AnchorDocument_RevertsOnZeroReferences() public {
        _register();
        vm.expectRevert(LandRegistry.ZeroReference.selector);
        _anchor(PARCEL, bytes32(0), DEED_TYPE);
        vm.expectRevert(LandRegistry.ZeroReference.selector);
        _anchor(PARCEL, DEED, bytes32(0));
    }

    // -- transfers: initiation ----------------------------------------------------------------------

    function test_InitiateTransfer_RecordsPendingRequest() public {
        _register();
        _anchor(PARCEL, DEED, DEED_TYPE);

        vm.expectEmit(address(registry));
        emit LandRegistry.TransferInitiated(1, PARCEL, OWNER_A, OWNER_B, DEED, conveyancer);
        uint256 transferId = _initiate();

        assertEq(transferId, 1);
        assertEq(registry.transferCount(), 1);
        LandRegistry.Transfer memory transfer = registry.getTransfer(transferId);
        assertEq(transfer.parcelId, PARCEL);
        assertEq(transfer.fromRef, OWNER_A);
        assertEq(transfer.toRef, OWNER_B);
        assertEq(transfer.deedHash, DEED);
        assertEq(transfer.initiatedBy, conveyancer);
        assertEq(uint8(transfer.status), uint8(LandRegistry.TransferStatus.Pending));
        assertEq(registry.getParcel(PARCEL).pendingTransferId, transferId);
    }

    function test_InitiateTransfer_RevertsForNonConveyancer() public {
        _register();
        _anchor(PARCEL, DEED, DEED_TYPE);
        vm.expectRevert(
            abi.encodeWithSelector(
                IAccessControl.AccessControlUnauthorizedAccount.selector, registrar, conveyancerRole
            )
        );
        vm.prank(registrar);
        registry.initiateTransfer(PARCEL, OWNER_B, DEED);
    }

    function test_InitiateTransfer_RevertsWhenDocumentIsNotADeed() public {
        _register();
        _anchor(PARCEL, SURVEY, SURVEY_TYPE);
        vm.expectRevert(
            abi.encodeWithSelector(LandRegistry.DeedNotAnchoredForParcel.selector, SURVEY, PARCEL)
        );
        vm.prank(conveyancer);
        registry.initiateTransfer(PARCEL, OWNER_B, SURVEY);
    }

    function test_InitiateTransfer_RevertsWhenDeedBelongsToAnotherParcel() public {
        _register();
        vm.prank(registrar);
        registry.registerParcel(OTHER_PARCEL, OWNER_A, META);
        _anchor(OTHER_PARCEL, DEED, DEED_TYPE);

        vm.expectRevert(abi.encodeWithSelector(LandRegistry.DeedNotAnchoredForParcel.selector, DEED, PARCEL));
        _initiate();
    }

    function test_InitiateTransfer_RevertsWhenDeedNeverAnchored() public {
        _register();
        vm.expectRevert(abi.encodeWithSelector(LandRegistry.DeedNotAnchoredForParcel.selector, DEED, PARCEL));
        _initiate();
    }

    function test_InitiateTransfer_RevertsWhenRecipientIsCurrentOwner() public {
        _register();
        _anchor(PARCEL, DEED, DEED_TYPE);
        vm.expectRevert(abi.encodeWithSelector(LandRegistry.SameOwner.selector, OWNER_A));
        vm.prank(conveyancer);
        registry.initiateTransfer(PARCEL, OWNER_A, DEED);
    }

    function test_InitiateTransfer_RevertsWhenAnotherIsPending() public {
        uint256 transferId = _readyTransfer();
        _anchor(PARCEL, SURVEY, DEED_TYPE);
        vm.expectRevert(
            abi.encodeWithSelector(LandRegistry.TransferAlreadyPending.selector, PARCEL, transferId)
        );
        vm.prank(conveyancer);
        registry.initiateTransfer(PARCEL, OWNER_B, SURVEY);
    }

    function test_InitiateTransfer_RevertsWhenDeedAlreadyUsed() public {
        uint256 transferId = _readyTransfer();
        vm.prank(registrar);
        registry.approveTransfer(transferId);

        vm.expectRevert(abi.encodeWithSelector(LandRegistry.DeedAlreadyUsed.selector, DEED));
        vm.prank(conveyancer);
        registry.initiateTransfer(PARCEL, OWNER_A, DEED);
    }

    // -- transfers: approval ------------------------------------------------------------------------

    function test_ApproveTransfer_CompletesAtThreshold() public {
        uint256 transferId = _readyTransfer();
        vm.warp(block.timestamp + 2 days);

        vm.expectEmit(address(registry));
        emit LandRegistry.TransferApproved(transferId, registrar, 1, 1);
        vm.expectEmit(address(registry));
        emit LandRegistry.TransferCompleted(transferId, PARCEL, OWNER_A, OWNER_B);
        vm.prank(registrar);
        registry.approveTransfer(transferId);

        LandRegistry.Parcel memory parcel = registry.getParcel(PARCEL);
        assertEq(parcel.ownerRef, OWNER_B);
        assertEq(parcel.transferCount, 1);
        assertEq(parcel.pendingTransferId, 0);
        assertEq(parcel.updatedAt, block.timestamp);

        LandRegistry.Transfer memory transfer = registry.getTransfer(transferId);
        assertEq(uint8(transfer.status), uint8(LandRegistry.TransferStatus.Completed));
        assertEq(transfer.closedAt, block.timestamp);
        assertTrue(registry.isDeedUsed(DEED));
        assertTrue(registry.hasApproved(transferId, registrar));
    }

    function test_ApproveTransfer_NeedsDistinctApproversAtHigherThreshold() public {
        vm.prank(admin);
        registry.setRequiredApprovals(2);
        uint256 transferId = _readyTransfer();

        vm.prank(registrar);
        registry.approveTransfer(transferId);
        assertEq(uint8(registry.getTransfer(transferId).status), uint8(LandRegistry.TransferStatus.Pending));

        vm.expectRevert(abi.encodeWithSelector(LandRegistry.AlreadyApproved.selector, transferId, registrar));
        vm.prank(registrar);
        registry.approveTransfer(transferId);

        vm.prank(registrar2);
        registry.approveTransfer(transferId);
        assertEq(uint8(registry.getTransfer(transferId).status), uint8(LandRegistry.TransferStatus.Completed));
        assertEq(registry.getTransfer(transferId).approvals, 2);
    }

    function test_ApproveTransfer_RevertsForInitiator() public {
        vm.prank(admin);
        registry.grantRole(registrarRole, conveyancer);
        uint256 transferId = _readyTransfer();

        vm.expectRevert(abi.encodeWithSelector(LandRegistry.InitiatorCannotApprove.selector, transferId));
        vm.prank(conveyancer);
        registry.approveTransfer(transferId);
    }

    function test_ApproveTransfer_RevertsWhenNotPending() public {
        vm.expectRevert(abi.encodeWithSelector(LandRegistry.TransferNotPending.selector, 99));
        vm.prank(registrar);
        registry.approveTransfer(99);
    }

    function test_ApproveTransfer_RevertsForNonRegistrar() public {
        uint256 transferId = _readyTransfer();
        vm.expectRevert(
            abi.encodeWithSelector(
                IAccessControl.AccessControlUnauthorizedAccount.selector, outsider, registrarRole
            )
        );
        vm.prank(outsider);
        registry.approveTransfer(transferId);
    }

    function test_FinalizeTransfer_AfterThresholdLowered() public {
        vm.prank(admin);
        registry.setRequiredApprovals(2);
        uint256 transferId = _readyTransfer();
        vm.prank(registrar);
        registry.approveTransfer(transferId);

        vm.expectRevert(
            abi.encodeWithSelector(LandRegistry.ApprovalThresholdNotMet.selector, transferId, 1, 2)
        );
        vm.prank(registrar2);
        registry.finalizeTransfer(transferId);

        vm.prank(admin);
        registry.setRequiredApprovals(1);
        vm.prank(registrar2);
        registry.finalizeTransfer(transferId);
        assertEq(registry.getParcel(PARCEL).ownerRef, OWNER_B);
    }

    // -- transfers: cancellation --------------------------------------------------------------------

    function test_CancelTransfer_ByInitiatorFreesParcelAndDeed() public {
        uint256 transferId = _readyTransfer();

        vm.expectEmit(address(registry));
        emit LandRegistry.TransferCancelled(transferId, PARCEL, "WITHDRAWN", conveyancer);
        vm.prank(conveyancer);
        registry.cancelTransfer(transferId, "WITHDRAWN");

        assertEq(uint8(registry.getTransfer(transferId).status), uint8(LandRegistry.TransferStatus.Cancelled));
        assertEq(registry.getParcel(PARCEL).pendingTransferId, 0);
        assertEq(registry.getParcel(PARCEL).ownerRef, OWNER_A);
        assertFalse(registry.isDeedUsed(DEED));

        uint256 retryId = _initiate();
        assertEq(retryId, 2);
    }

    function test_CancelTransfer_ByRegistrar() public {
        uint256 transferId = _readyTransfer();
        vm.prank(registrar);
        registry.cancelTransfer(transferId, "DISPUTED");
        assertEq(uint8(registry.getTransfer(transferId).status), uint8(LandRegistry.TransferStatus.Cancelled));
    }

    function test_CancelTransfer_RevertsForOutsider() public {
        uint256 transferId = _readyTransfer();
        vm.expectRevert(
            abi.encodeWithSelector(LandRegistry.NotAuthorisedToCancel.selector, transferId, outsider)
        );
        vm.prank(outsider);
        registry.cancelTransfer(transferId, "NOPE");
    }

    function test_CancelTransfer_RevertsWhenCompleted() public {
        uint256 transferId = _readyTransfer();
        vm.prank(registrar);
        registry.approveTransfer(transferId);
        vm.expectRevert(abi.encodeWithSelector(LandRegistry.TransferNotPending.selector, transferId));
        vm.prank(registrar);
        registry.cancelTransfer(transferId, "LATE");
    }

    // -- audit checkpoints --------------------------------------------------------------------------

    function test_RecordAuditCheckpoint_AppendsAndMustAdvance() public {
        bytes32 head = keccak256("audit-head-10");
        vm.expectEmit(address(registry));
        emit LandRegistry.AuditCheckpointRecorded(0, head, 10, registrar);
        vm.prank(registrar);
        registry.recordAuditCheckpoint(head, 10);

        assertEq(registry.checkpointCount(), 1);
        LandRegistry.Checkpoint memory checkpoint = registry.getCheckpoint(0);
        assertEq(checkpoint.headHash, head);
        assertEq(checkpoint.entryCount, 10);
        assertEq(checkpoint.recordedBy, registrar);

        vm.expectRevert(abi.encodeWithSelector(LandRegistry.CheckpointNotAdvancing.selector, 10, 10));
        vm.prank(registrar);
        registry.recordAuditCheckpoint(keccak256("other"), 10);
    }

    function test_RecordAuditCheckpoint_RevertsOnZeroHead() public {
        vm.expectRevert(LandRegistry.ZeroReference.selector);
        vm.prank(registrar);
        registry.recordAuditCheckpoint(bytes32(0), 1);
    }

    // -- fuzz ---------------------------------------------------------------------------------------

    function testFuzz_RegisterParcel(bytes32 parcelId, bytes32 ownerRef, bytes32 metadataHash) public {
        vm.assume(parcelId != bytes32(0) && ownerRef != bytes32(0) && metadataHash != bytes32(0));
        vm.prank(registrar);
        registry.registerParcel(parcelId, ownerRef, metadataHash);
        assertEq(registry.getParcel(parcelId).ownerRef, ownerRef);
        assertEq(registry.getParcel(parcelId).metadataHash, metadataHash);
    }

    function testFuzz_OwnershipChainFollowsEveryTransfer(uint8 hops) public {
        hops = uint8(bound(hops, 1, 25));
        _register();
        bytes32 owner = OWNER_A;

        for (uint256 i = 0; i < hops; ++i) {
            bytes32 deed = keccak256(abi.encode("deed", i));
            bytes32 next = keccak256(abi.encode("owner", i));
            _anchor(PARCEL, deed, DEED_TYPE);
            vm.prank(conveyancer);
            uint256 transferId = registry.initiateTransfer(PARCEL, next, deed);
            vm.prank(i % 2 == 0 ? registrar : registrar2);
            registry.approveTransfer(transferId);

            LandRegistry.Transfer memory transfer = registry.getTransfer(transferId);
            assertEq(transfer.fromRef, owner);
            assertEq(transfer.toRef, next);
            owner = next;
        }

        LandRegistry.Parcel memory parcel = registry.getParcel(PARCEL);
        assertEq(parcel.ownerRef, owner);
        assertEq(parcel.transferCount, hops);
        assertEq(registry.transferCount(), hops);
    }
}
