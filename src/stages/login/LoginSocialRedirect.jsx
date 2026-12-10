import { useEffect, useRef } from "react";

export default function LoginSocialRedirect({ step, onRedirect }) {
  const redirectStarted = useRef(false);

  useEffect(() => {
    if (redirectStarted.current) return;

    redirectStarted.current = true;
    onRedirect(step);
  }, [onRedirect, step]);

  return <div>Redirecting to your identity provider…</div>;
}
