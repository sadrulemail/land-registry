/** A LandRegistry deployment on one chain, as written by contracts/script/Deploy.s.sol. */
export interface Deployment {
  readonly landRegistry: `0x${string}`;
  readonly deployedAtBlock: number;
  readonly requiredApprovals: number;
}
