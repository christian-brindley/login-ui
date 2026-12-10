import { useCallback, useEffect, useState } from "react";

export default function LoginEmail({ step, onNext }) {
  const emailCallback = step.getCallbackOfType("StringAttributeInputCallback");
  const actionCallback = step.getCallbackOfType("ChoiceCallback");
  const idpCallback = step.getCallbackOfType("IdPCallback");
  const stageMetadata = step
    .getCallbackOfType("MetadataCallback")
    .getOutputByName("data");

  const [email, setEmail] = useState("");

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

  const clientId = stageMetadata?.oneTap?.clientId;
  const nonce = idpCallback.getOutputByName("nonce");

  useEffect(() => {
    if (!clientId || !nonce) return; // journey didn't send One Tap config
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
      window.google?.accounts?.id?.cancel();
    };
  }, [clientId, handleGoogleCredential, nonce]);

  function handleSubmit(e) {
    e.preventDefault(); // prevent page reload
    emailCallback.setValue(email);
    onNext();
  }

  return (
    <form onSubmit={handleSubmit}>
      <div className="panel-header">
        <div className="panel-title">{step.getHeader()}</div>
        <div className="panel-description">
          We have sent a code to {stageMetadata.emailAddress}. Please enter it
          here.
        </div>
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
      <div className="input-error-message">{stageMetadata.errorMessage}</div>
      <div className="panel-link-row">
        <button type="button" className="button-link" onClick={handleSubmit}>
          Not registered?
        </button>
      </div>
    </form>
  );
}
