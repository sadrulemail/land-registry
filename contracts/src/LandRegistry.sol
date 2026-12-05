// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {AccessControl} from "@openzeppelin/contracts/access/AccessControl.sol";
import {Pausable} from "@openzeppelin/contracts/utils/Pausable.sol";

/// @title LandRegistry
/// @notice Evidence ledger for property records. It keeps, per parcel, the party the parcel is recorded
///         against, the fingerprints (SHA-256) of its documents, every transfer request with its approvals,
///         and checkpoints of the off-chain audit log.
/// @dev LEGAL NOTICE: these records are evidence only. They do not create, prove or transfer legal title,
///      which is established by the jurisdiction's official land register and by deeds executed under its
///      law. No personal data is stored on-chain: parties appear as salted pseudonymous references, and
///      documents appear only as fingerprints.
contract LandRegistry is AccessControl, Pausable {
    /// @notice Registry office accounts: register parcels, approve transfers, record audit checkpoints.
    bytes32 public constant REGISTRAR_ROLE = keccak256("REGISTRAR_ROLE");
    /// @notice Legal firm accounts: anchor documents and initiate transfers.
    bytes32 public constant CONVEYANCER_ROLE = keccak256("CONVEYANCER_ROLE");
    /// @notice Document type a transfer must reference.
    bytes32 public constant DOC_TYPE_DEED = "DEED";
    /// @notice Upper bound for the approval threshold, to keep a typo from freezing every transfer.
    uint8 public constant MAX_REQUIRED_APPROVALS = 5;

    enum TransferStatus {
        None,
        Pending,
        Completed,
        Cancelled
    }

    struct Parcel {
        bytes32 ownerRef;
        bytes32 metadataHash;
        uint64 registeredAt;
        uint64 updatedAt;
        uint32 transferCount;
        uint256 pendingTransferId;
    }

    struct DocumentRecord {
        bytes32 parcelId;
        bytes32 docType;
        address recordedBy;
        uint64 recordedAt;
    }

    struct Transfer {
        bytes32 parcelId;
        bytes32 fromRef;
        bytes32 toRef;
        bytes32 deedHash;
        address initiatedBy;
        uint64 initiatedAt;
        uint64 closedAt;
        uint8 approvals;
        TransferStatus status;
    }

    struct Checkpoint {
        bytes32 headHash;
        uint64 entryCount;
        uint64 recordedAt;
        address recordedBy;
    }

    /// @notice Distinct registrar approvals needed before a transfer completes.
    uint8 public requiredApprovals;
    /// @notice Number of registered parcels.
    uint256 public parcelCount;
    /// @notice Number of transfer requests ever created; also the id of the latest one.
    uint256 public transferCount;

    mapping(bytes32 parcelId => Parcel) private _parcels;
    mapping(bytes32 docHash => DocumentRecord) private _documents;
    mapping(uint256 transferId => Transfer) private _transfers;
    mapping(uint256 transferId => mapping(address approver => bool)) private _approved;
    mapping(bytes32 deedHash => bool) private _deedUsed;
    Checkpoint[] private _checkpoints;

    event ParcelRegistered(
        bytes32 indexed parcelId, bytes32 indexed ownerRef, bytes32 metadataHash, address indexed registrar
    );
    event ParcelMetadataUpdated(
        bytes32 indexed parcelId, bytes32 previousHash, bytes32 newHash, address indexed registrar
    );
    event DocumentAnchored(
        bytes32 indexed docHash, bytes32 indexed parcelId, bytes32 indexed docType, address recordedBy
    );
    event TransferInitiated(
        uint256 indexed transferId,
        bytes32 indexed parcelId,
        bytes32 fromRef,
        bytes32 toRef,
        bytes32 deedHash,
        address indexed initiatedBy
    );
    event TransferApproved(
        uint256 indexed transferId, address indexed approver, uint8 approvals, uint8 required
    );
    event TransferCompleted(
        uint256 indexed transferId, bytes32 indexed parcelId, bytes32 fromRef, bytes32 toRef
    );
    event TransferCancelled(
        uint256 indexed transferId, bytes32 indexed parcelId, bytes32 reasonCode, address indexed cancelledBy
    );
    event AuditCheckpointRecorded(
        uint256 indexed index, bytes32 headHash, uint64 entryCount, address indexed recordedBy
    );
    event RequiredApprovalsChanged(uint8 previous, uint8 current);

    error ZeroAddress();
    error ZeroReference();
    error InvalidRequiredApprovals(uint8 value);
    error ParcelAlreadyRegistered(bytes32 parcelId);
    error ParcelNotFound(bytes32 parcelId);
    error NotAuthorisedToAnchor(address caller);
    error DocumentAlreadyAnchored(bytes32 docHash);
    error DeedNotAnchoredForParcel(bytes32 deedHash, bytes32 parcelId);
    error DeedAlreadyUsed(bytes32 deedHash);
    error SameOwner(bytes32 ownerRef);
    error TransferAlreadyPending(bytes32 parcelId, uint256 transferId);
    error TransferNotPending(uint256 transferId);
    error InitiatorCannotApprove(uint256 transferId);
    error AlreadyApproved(uint256 transferId, address approver);
    error ApprovalThresholdNotMet(uint256 transferId, uint8 approvals, uint8 required);
    error NotAuthorisedToCancel(uint256 transferId, address caller);
    error CheckpointNotAdvancing(uint64 lastCount, uint64 newCount);

    constructor(address admin, uint8 requiredApprovals_) {
        if (admin == address(0)) revert ZeroAddress();
        _setRequiredApprovals(requiredApprovals_);
        _grantRole(DEFAULT_ADMIN_ROLE, admin);
    }

    // ---------------------------------------------------------------------------------------------------
    // Parcels
    // ---------------------------------------------------------------------------------------------------

    /// @notice Registers a parcel against its first recorded party.
    /// @param parcelId keccak256 of the jurisdiction code and official title number.
    /// @param ownerRef Salted pseudonymous reference of the recorded party.
    /// @param metadataHash SHA-256 of the canonical off-chain parcel record.
    function registerParcel(bytes32 parcelId, bytes32 ownerRef, bytes32 metadataHash)
        external
        onlyRole(REGISTRAR_ROLE)
        whenNotPaused
    {
        if (parcelId == bytes32(0) || ownerRef == bytes32(0) || metadataHash == bytes32(0)) {
            revert ZeroReference();
        }
        Parcel storage parcel = _parcels[parcelId];
        if (parcel.registeredAt != 0) revert ParcelAlreadyRegistered(parcelId);

        uint64 nowTs = uint64(block.timestamp);
        parcel.ownerRef = ownerRef;
        parcel.metadataHash = metadataHash;
        parcel.registeredAt = nowTs;
        parcel.updatedAt = nowTs;
        unchecked {
            ++parcelCount;
        }
        emit ParcelRegistered(parcelId, ownerRef, metadataHash, msg.sender);
    }

    /// @notice Records a new fingerprint of the off-chain parcel record, for example after a boundary survey.
    function updateParcelMetadata(bytes32 parcelId, bytes32 metadataHash)
        external
        onlyRole(REGISTRAR_ROLE)
        whenNotPaused
    {
        if (metadataHash == bytes32(0)) revert ZeroReference();
        Parcel storage parcel = _requireParcel(parcelId);
        bytes32 previous = parcel.metadataHash;
        parcel.metadataHash = metadataHash;
        parcel.updatedAt = uint64(block.timestamp);
        emit ParcelMetadataUpdated(parcelId, previous, metadataHash, msg.sender);
    }

    // ---------------------------------------------------------------------------------------------------
    // Documents
    // ---------------------------------------------------------------------------------------------------

    /// @notice Anchors the SHA-256 fingerprint of a document that belongs to a parcel.
    /// @dev The document itself stays off-chain. A fingerprint can be anchored once, to one parcel.
    function anchorDocument(bytes32 parcelId, bytes32 docHash, bytes32 docType) external whenNotPaused {
        if (!hasRole(REGISTRAR_ROLE, msg.sender) && !hasRole(CONVEYANCER_ROLE, msg.sender)) {
            revert NotAuthorisedToAnchor(msg.sender);
        }
        if (docHash == bytes32(0) || docType == bytes32(0)) revert ZeroReference();
        _requireParcel(parcelId);
        DocumentRecord storage record = _documents[docHash];
        if (record.recordedAt != 0) revert DocumentAlreadyAnchored(docHash);

        record.parcelId = parcelId;
        record.docType = docType;
        record.recordedBy = msg.sender;
        record.recordedAt = uint64(block.timestamp);
        emit DocumentAnchored(docHash, parcelId, docType, msg.sender);
    }

    // ---------------------------------------------------------------------------------------------------
    // Transfers
    // ---------------------------------------------------------------------------------------------------

    /// @notice Opens a transfer request backed by a deed already anchored to the parcel.
    /// @return transferId Id of the new request.
    function initiateTransfer(bytes32 parcelId, bytes32 toRef, bytes32 deedHash)
        external
        onlyRole(CONVEYANCER_ROLE)
        whenNotPaused
        returns (uint256 transferId)
    {
        if (toRef == bytes32(0)) revert ZeroReference();
        Parcel storage parcel = _requireParcel(parcelId);
        if (parcel.pendingTransferId != 0) revert TransferAlreadyPending(parcelId, parcel.pendingTransferId);
        if (toRef == parcel.ownerRef) revert SameOwner(toRef);

        DocumentRecord storage deed = _documents[deedHash];
        if (deed.parcelId != parcelId || deed.docType != DOC_TYPE_DEED) {
            revert DeedNotAnchoredForParcel(deedHash, parcelId);
        }
        if (_deedUsed[deedHash]) revert DeedAlreadyUsed(deedHash);

        transferId = ++transferCount;
        _transfers[transferId] = Transfer({
            parcelId: parcelId,
            fromRef: parcel.ownerRef,
            toRef: toRef,
            deedHash: deedHash,
            initiatedBy: msg.sender,
            initiatedAt: uint64(block.timestamp),
            closedAt: 0,
            approvals: 0,
            status: TransferStatus.Pending
        });
        parcel.pendingTransferId = transferId;
        emit TransferInitiated(transferId, parcelId, parcel.ownerRef, toRef, deedHash, msg.sender);
    }

    /// @notice Adds a registrar approval; the transfer completes when the threshold is reached.
    /// @dev Separation of duties: the account that initiated a transfer cannot approve it.
    function approveTransfer(uint256 transferId) external onlyRole(REGISTRAR_ROLE) whenNotPaused {
        Transfer storage transfer = _requirePending(transferId);
        if (transfer.initiatedBy == msg.sender) revert InitiatorCannotApprove(transferId);
        if (_approved[transferId][msg.sender]) revert AlreadyApproved(transferId, msg.sender);

        _approved[transferId][msg.sender] = true;
        uint8 approvals = ++transfer.approvals;
        emit TransferApproved(transferId, msg.sender, approvals, requiredApprovals);

        if (approvals >= requiredApprovals) _complete(transferId, transfer);
    }

    /// @notice Completes a transfer whose approvals already meet a threshold that was lowered afterwards.
    function finalizeTransfer(uint256 transferId) external onlyRole(REGISTRAR_ROLE) whenNotPaused {
        Transfer storage transfer = _requirePending(transferId);
        if (transfer.approvals < requiredApprovals) {
            revert ApprovalThresholdNotMet(transferId, transfer.approvals, requiredApprovals);
        }
        _complete(transferId, transfer);
    }

    /// @notice Cancels a pending transfer. Allowed for the initiating account and for registrars.
    /// @param reasonCode Short reason code, for example "WITHDRAWN" or "DISPUTED".
    function cancelTransfer(uint256 transferId, bytes32 reasonCode) external whenNotPaused {
        Transfer storage transfer = _requirePending(transferId);
        if (transfer.initiatedBy != msg.sender && !hasRole(REGISTRAR_ROLE, msg.sender)) {
            revert NotAuthorisedToCancel(transferId, msg.sender);
        }
        transfer.status = TransferStatus.Cancelled;
        transfer.closedAt = uint64(block.timestamp);
        _parcels[transfer.parcelId].pendingTransferId = 0;
        emit TransferCancelled(transferId, transfer.parcelId, reasonCode, msg.sender);
    }

    // ---------------------------------------------------------------------------------------------------
    // Audit checkpoints
    // ---------------------------------------------------------------------------------------------------

    /// @notice Anchors the head hash of the off-chain, hash-chained audit log.
    /// @param headHash Hash of the latest audit entry.
    /// @param entryCount Number of entries the head covers; must grow with every checkpoint.
    function recordAuditCheckpoint(bytes32 headHash, uint64 entryCount)
        external
        onlyRole(REGISTRAR_ROLE)
        whenNotPaused
    {
        if (headHash == bytes32(0)) revert ZeroReference();
        uint256 count = _checkpoints.length;
        uint64 last = count == 0 ? 0 : _checkpoints[count - 1].entryCount;
        if (entryCount <= last) revert CheckpointNotAdvancing(last, entryCount);

        _checkpoints.push(
            Checkpoint({
                headHash: headHash,
                entryCount: entryCount,
                recordedAt: uint64(block.timestamp),
                recordedBy: msg.sender
            })
        );
        emit AuditCheckpointRecorded(count, headHash, entryCount, msg.sender);
    }

    // ---------------------------------------------------------------------------------------------------
    // Administration
    // ---------------------------------------------------------------------------------------------------

    function setRequiredApprovals(uint8 value) external onlyRole(DEFAULT_ADMIN_ROLE) {
        _setRequiredApprovals(value);
    }

    function pause() external onlyRole(DEFAULT_ADMIN_ROLE) {
        _pause();
    }

    function unpause() external onlyRole(DEFAULT_ADMIN_ROLE) {
        _unpause();
    }

    // ---------------------------------------------------------------------------------------------------
    // Views
    // ---------------------------------------------------------------------------------------------------

    function isRegistered(bytes32 parcelId) external view returns (bool) {
        return _parcels[parcelId].registeredAt != 0;
    }

    function getParcel(bytes32 parcelId) external view returns (Parcel memory) {
        return _parcels[parcelId];
    }

    /// @notice Returns the anchor of a fingerprint; `recordedAt == 0` means it was never anchored.
    function getDocument(bytes32 docHash) external view returns (DocumentRecord memory) {
        return _documents[docHash];
    }

    function getTransfer(uint256 transferId) external view returns (Transfer memory) {
        return _transfers[transferId];
    }

    function hasApproved(uint256 transferId, address approver) external view returns (bool) {
        return _approved[transferId][approver];
    }

    function isDeedUsed(bytes32 deedHash) external view returns (bool) {
        return _deedUsed[deedHash];
    }

    function checkpointCount() external view returns (uint256) {
        return _checkpoints.length;
    }

    function getCheckpoint(uint256 index) external view returns (Checkpoint memory) {
        return _checkpoints[index];
    }

    // ---------------------------------------------------------------------------------------------------
    // Internal
    // ---------------------------------------------------------------------------------------------------

    function _complete(uint256 transferId, Transfer storage transfer) private {
        Parcel storage parcel = _parcels[transfer.parcelId];
        uint64 nowTs = uint64(block.timestamp);

        transfer.status = TransferStatus.Completed;
        transfer.closedAt = nowTs;
        _deedUsed[transfer.deedHash] = true;

        parcel.ownerRef = transfer.toRef;
        parcel.updatedAt = nowTs;
        parcel.pendingTransferId = 0;
        unchecked {
            ++parcel.transferCount;
        }
        emit TransferCompleted(transferId, transfer.parcelId, transfer.fromRef, transfer.toRef);
    }

    function _setRequiredApprovals(uint8 value) private {
        if (value == 0 || value > MAX_REQUIRED_APPROVALS) revert InvalidRequiredApprovals(value);
        emit RequiredApprovalsChanged(requiredApprovals, value);
        requiredApprovals = value;
    }

    function _requireParcel(bytes32 parcelId) private view returns (Parcel storage parcel) {
        parcel = _parcels[parcelId];
        if (parcel.registeredAt == 0) revert ParcelNotFound(parcelId);
    }

    function _requirePending(uint256 transferId) private view returns (Transfer storage transfer) {
        transfer = _transfers[transferId];
        if (transfer.status != TransferStatus.Pending) revert TransferNotPending(transferId);
    }
}
