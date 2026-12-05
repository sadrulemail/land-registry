import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  type Relation,
  Unique,
} from 'typeorm';
import { User } from '../users/user.entity';
import { Transfer } from './transfer.entity';

@Entity('transfer_approvals')
@Unique('transfer_approvals_unique', ['transferId', 'approverAddress'])
export class TransferApproval {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'transfer_id', type: 'uuid' })
  transferId: string;

  @ManyToOne(() => Transfer, (transfer) => transfer.approvals)
  @JoinColumn({ name: 'transfer_id' })
  transfer: Relation<Transfer>;

  @Column({ name: 'approver_id', type: 'uuid' })
  approverId: string;

  @ManyToOne(() => User, { eager: true })
  @JoinColumn({ name: 'approver_id' })
  approver: Relation<User>;

  @Column({ name: 'approver_address', type: 'varchar', length: 42 })
  approverAddress: string;

  @Column({ name: 'tx_hash', type: 'char', length: 66 })
  txHash: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}
