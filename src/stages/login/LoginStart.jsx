import { useCallback, useEffect, useRef, useState } from "react";

// Brand icons drawn inline so no image assets are needed
function GoogleIcon() {
  return (
    <svg className="social-icon" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09C6.22 6.86 8.87 4.75 12 4.75z"
      />
    </svg>
  );
}

function AppleIcon() {
  return (
    <svg className="social-icon" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#000000"
        d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.702"
      />
    </svg>
  );
}

function FacebookIcon() {
  return (
    <svg className="social-icon" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#1877F2"
        d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"
      />
    </svg>
  );
}

export default function LoginEmail({ step, onNext }) {
  const emailCallback = step.getCallbackOfType("StringAttributeInputCallback");
  const actionCallback = step.getCallbackOfType("ChoiceCallback");
  const stageMetadata = step
    .getCallbackOfType("MetadataCallback")
    .getOutputByName("data");

  const [email, setEmail] = useState("");
  const socialSignIn = useRef(false);

  const handleGoogleCredential = useCallback(
    (response) => {
      // Picked up per-request by googleIdTokenMiddleware and sent as x-id-token
      window.googleIdToken = response.credential;
      // Tell the journey this submission is a One Tap sign-in, then submit now
      actionCallback.setChoiceValue("ONETAP");
      onNext();
    },
    [actionCallback, onNext],
  );

  // Values emitted by the journey in the MetadataCallback
  const clientId = stageMetadata?.oneTap?.clientId;
  const nonce = stageMetadata?.oneTap?.nonce;

  useEffect(() => {
    if (!clientId || !nonce) return; // journey didn't send One Tap config
    // The social popup runs this app too, but should not start a second One Tap flow.
    if (window.opener && window.name === "social-login") return;

    let disposed = false;

    function init() {
      if (disposed || !window.google?.accounts?.id) return;
      window.google.accounts.id.initialize({
        client_id: clientId,
        nonce,
        callback: handleGoogleCredential,
      });
      window.google.accounts.id.prompt();
    }

    if (window.google?.accounts?.id) {
      // Library already loaded (e.g. second visit to this stage)
      init();
    } else {
      // Script is loaded async from public/index.html; GSI calls this
      // global when it's ready.
      window.onGoogleLibraryLoad = init;
      // In case it finished loading between the check and the assignment
      if (window.google?.accounts?.id) init();
    }

    return () => {
      // Dismiss the prompt if the user advances to another stage
      disposed = true;
      if (!socialSignIn.current) {
        // Cancelling an active FedCM request logs an expected AbortError. Keep
        // One Tap active while the browser opens the social-login popup.
        window.google?.accounts?.id?.cancel();
      }
    };
  }, [clientId, handleGoogleCredential, nonce]);

  function handleSubmit(e) {
    e.preventDefault(); // prevent page reload
    emailCallback.setValue(email);
    actionCallback.setChoiceValue("EMAIL");
    onNext();
  }

  // Social sign-in: tell the journey which provider was picked, then submit
  function handleSocialSignIn(provider) {
    socialSignIn.current = true;
    actionCallback.setChoiceValue(`SOCIAL_${provider}`);
    onNext();
  }

  return (
    <form className="login-start-form" onSubmit={handleSubmit}>
      <div className="panel-header">
        <div className="panel-title">{step.getHeader()}</div>
        <div className="panel-description">{step.getDescription()}</div>
      </div>
      <div className="input-with-action">
        <input
          className="form-control"
          type="email"
          name="email"
          placeholder={emailCallback.getPrompt()}
          autoFocus
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          autoComplete="webauthn"
        />

        <button
          type="submit"
          className="input-action-button"
          aria-label="Next"
          disabled={!email.trim()}
        >
          &gt;
        </button>
      </div>
      <div className="social-divider">Or login with your social ID</div>
      <div className="social-button-row">
        <button
          type="button"
          className="social-button"
          aria-label="Continue with Google"
          onClick={() => handleSocialSignIn("Google")}
        >
          <GoogleIcon />
        </button>
        <button
          type="button"
          className="social-button"
          aria-label="Continue with Apple"
          onClick={() => handleSocialSignIn("Apple")}
        >
          <AppleIcon />
        </button>
        <button
          type="button"
          className="social-button"
          aria-label="Continue with Facebook"
          onClick={() => handleSocialSignIn("Facebook")}
        >
          <FacebookIcon />
        </button>
      </div>
      <div className="input-error-message">{stageMetadata.errorMessage}</div>
    </form>
  );
}
