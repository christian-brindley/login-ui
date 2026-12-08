import { useEffect, useRef } from "react";

export default function LoginSuccess({ step }) {
  const payload = JSON.stringify(step.payload, null, 2);
  const textAreaRef = useRef(null);

  useEffect(() => {
    const textArea = textAreaRef.current;
    textArea.style.height = "auto";
    textArea.style.height = `${textArea.scrollHeight}px`;
  }, [payload]);

  return (
    <div style={{ display: "grid", gap: "10px" }}>
      <div>Success</div>
      <textarea
        className="form-control"
        aria-label="Login response payload"
        ref={textAreaRef}
        cols={50}
        rows={1}
        style={{ overflow: "hidden", resize: "none" }}
        readOnly
        value={payload}
      />
    </div>
  );
}
