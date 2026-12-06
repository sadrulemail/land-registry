import { type EntityManager, IsNull } from 'typeorm';
import { todayIso } from '../../common/validation';
import { OwnershipRecord } from '../parcels/ownership-record.entity';
import type { LandRecordSummaryView } from '../parcels/parcels.views';
import { Encumbrance } from './encumbrance.entity';
import { LandTaxPayment } from './land-tax-payment.entity';
import { landTaxStatus, MutationStatus, mutationState } from './land-record-status';
import { Mutation } from './mutation.entity';

/**
 * Where a parcel's mutation, land tax and encumbrance records stand. Shared by the parcel page and the
 * due-diligence report so both always agree.
 */
export async function loadLandRecordSummary(
  manager: EntityManager,
  parcelId: string,
  today: string = todayIso(),
): Promise<LandRecordSummaryView> {
  const [current, mutations, payments, encumbrances] = await Promise.all([
    manager.findOneBy(OwnershipRecord, { parcelId, supersededAt: IsNull() }),
    manager.find(Mutation, { where: { parcelId }, order: { appliedOn: 'ASC' } }),
    manager.find(LandTaxPayment, { where: { parcelId, voidedAt: IsNull() } }),
    manager.find(Encumbrance, { where: { parcelId, releasedAt: IsNull() } }),
  ]);
  return {
    mutation: current
      ? mutationState({
          ownershipSource: current.source,
          ownerPartyId: current.partyId,
          ownerSince: current.effectiveFrom,
          mutations,
        })
      : 'UP_TO_DATE',
    openMutationId: mutations.find((mutation) => mutation.status === MutationStatus.Applied)?.id ?? null,
    landTax: landTaxStatus(
      payments.map((payment) => payment.fiscalYear),
      today,
    ),
    activeEncumbrances: encumbrances.length,
    blockingEncumbrances: encumbrances.filter((encumbrance) => encumbrance.blocksTransfer).length,
  };
}
