import type { MeView } from '../users/users.views';

export class SessionView {
  user: MeView;
  /** When the session cookie stops being accepted. */
  expiresAt: Date;
}
