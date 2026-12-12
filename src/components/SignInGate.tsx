// The first screen for anyone not signed in: sign in, create an account, or reset a password.
import { SignIn } from "../pages/Settings";

export default function SignInGate() {
  return (
    <div className="gate">
      <div className="gate-card">
        <img src="icon.svg" alt="" className="gate-logo" />
        <h1>Dual Given</h1>
        <p className="muted">Sign in to see your training.</p>
        <SignIn />
        <p className="small muted gate-foot">
          Students: use the email your instructor added you with. New here? Tap <b>Create an account instead</b>.
        </p>
      </div>
    </div>
  );
}
