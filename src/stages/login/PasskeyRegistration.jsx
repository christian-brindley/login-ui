import { useState } from "react";
import { WebAuthn, WebAuthnStepType } from "@forgerock/journey-client/webauthn";

export default function PasskeyRegistration({ step, onNext }) {
  // const emailCallback = step.getCallbackOfType("StringAttributeInputCallback");
  // const stageMetadata = step
  //   .getCallbackOfType("MetadataCallback")
  //   .getOutputByName("data");

  const [email, setEmail] = useState("");

  async function handleSubmit(e) {
    e.preventDefault(); // prevent page reload
    //  emailCallback.setValue(email);
    try {
      const result = await WebAuthn.register(step);
      console.log("got result", result);
    } catch (e) {
      console.error("Exception from webauthn registration:", e);
    }
    onNext();
  }

  return (
    <form onSubmit={handleSubmit}>
      <div className="panel-header">
        <div className="panel-title">{step.getHeader()}</div>
        <div className="panel-description">{step.getDescription()}</div>
      </div>
      <div className="input-with-action">
        <button
          type="submit"
          className="action-button"
          aria-label="Register Passkey"
        >
          Register Passkey
        </button>
      </div>
      {/* <div className="input-error-message">{stageMetadata.errorMessage}</div> */}
      <div className="panel-link-row">
        <button type="button" className="button-link" onClick={handleSubmit}>
          Skip
        </button>
      </div>
    </form>
  );
}
