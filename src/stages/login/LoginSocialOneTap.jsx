import { useEffect, useRef } from "react";

export default function LoginSocialOneTap({ step, onNext }) {
  const idpCallback = step.getCallbackOfType("IdPCallback");
  const submitted = useRef(false);

  useEffect(() => {
    if (submitted.current) return;

    submitted.current = true;
    idpCallback.setInputValue(window.googleIdToken);
    idpCallback.setInputValue("id_token", /token_type$/);
    onNext();
  }, [idpCallback, onNext]);

  return <div>Processing...</div>;
}
