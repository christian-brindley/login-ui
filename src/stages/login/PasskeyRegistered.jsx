import { useState } from "react";

export default function PasskeyRegistered({ step, onNext }) {
  async function handleSubmit(e) {
    onNext();
  }

  return (
    <form onSubmit={handleSubmit}>
      <div className="panel-header">
        <div className="panel-title">{step.getHeader()}</div>
        <div className="panel-description">{step.getDescription()}</div>
      </div>
      <div className="input-with-action">
        <button type="submit" className="action-button" aria-label="Continue">
          Continue
        </button>
      </div>
      {/* <div className="input-error-message">{stageMetadata.errorMessage}</div> */}
    </form>
  );
}
