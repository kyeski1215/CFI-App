// The first screen for anyone not signed in: sign in, create an account, or reset a password.
import { SignIn } from "../pages/Settings";
import { resetSignIn, wasBounced } from "../lib/sync";

export default function SignInGate() {
  return (
    <div className="gate">
      <div className="gate-card">
        <img src="icon.svg" alt="" className="gate-logo" />
        <h1>Dual Given</h1>
        <p className="muted">Sign in to see your training.</p>
        {wasBounced() && (
          <div className="gate-warn">
            <b>Signed straight back out?</b> An old sign-in saved in this browser can do that. Reset it and sign in again.
            Your students and logs aren't touched.
            <button className="btn sm" onClick={resetSignIn}>Reset sign-in</button>
          </div>
        )}
        <SignIn />
        <p className="small muted gate-foot">
          Students: create an account with any email, then enter the code your instructor gives you.
        </p>
      </div>
    </div>
  );
}
