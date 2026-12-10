import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { v4 as uuid } from "uuid";
import { journey } from "@forgerock/journey-client";

import LoginStart from "./stages/login/LoginStart";
import LoginEmail from "./stages/login/LoginEmail";
import LoginPassword from "./stages/login/LoginPassword";
import LoginEmailOTP from "./stages/login/LoginEmailOTP";
import LoginSocialRedirect from "./stages/login/LoginSocialRedirect";
import LoginSocialOneTap from "./stages/login/LoginSocialOneTap";
import LoginSuccess from "./stages/login/LoginSuccess";
import PasskeyRegistration from "./stages/login/PasskeyRegistration";
import PasskeyRegistered from "./stages/login/PasskeyRegistered";
import PasskeyNotRegistered from "./stages/login/PasskeyNotRegistered";

let journeyClient = null;

const StageHandlers = {
  LoginStart,
  LoginEmail,
  LoginPassword,
  LoginEmailOTP,
  LoginSocialRedirect,
  LoginSocialOneTap,
  LoginSuccess,
  PasskeyRegistration,
  PasskeyRegistered,
  PasskeyNotRegistered,
};
const FATAL = "Fatal";

const DEFAULT_WELLKNOWN =
  "https://openam-brindley.forgeblocks.com/am/oauth2/realms/root/realms/alpha/.well-known/openid-configuration";

export default function App() {
  const [activeStageName, setActiveStageName] = useState(null);
  const [step, setStep] = useState(null);

  const [showSettings, setShowSettings] = useState(false);
  const [wellknownUrl, setWellknownUrl] = useState(
    () => localStorage.getItem("wellknownUrl") || DEFAULT_WELLKNOWN,
  );

  // const url = new URL(document.location);
  // const urlParams = url.searchParams;

  function getRootTransactionId() {
    const urlParams = new URLSearchParams(window.location.search);
    return urlParams.get("transactionId")
      ? urlParams.get("transactionId")
      : uuid();
  }

  const rootTransactionId = useMemo(getRootTransactionId, []);
  const authRequestNumber = useRef(0);

  const transactionIdMiddleware = useCallback(
    (req, _action, next) => {
      authRequestNumber.current += 1;
      req.headers.append(
        "x-forgerock-transactionid",
        `${rootTransactionId}-request-${authRequestNumber.current}`,
      );
      next();
    },
    [rootTransactionId],
  );

  const forwardedKeys = useMemo(
    () =>
      new Set([
        "goto",
        "gotoOnFail",
        "authIndexType",
        "authIndexValue",
        "suspendedId",
        "noSession",
        "ForceAuth",
        "locale",
      ]),
    [],
  );

  const inboundParams = useMemo(
    () => new URLSearchParams(window.location.search),
    [],
  );

  const forwardInboundParams = useCallback(
    (req, action, next) => {
      if (action.type === "JOURNEY_START" || action.type === "JOURNEY_NEXT") {
        for (const key of forwardedKeys) {
          const values = inboundParams.getAll(key);
          if (!values.length) continue;

          // Replace any SDK-generated value, then preserve duplicates.
          req.url.searchParams.delete(key);
          for (const value of values) {
            req.url.searchParams.append(key, value);
          }
        }
      }

      next();
    },
    [forwardedKeys, inboundParams],
  );

  const googleIdTokenMiddleware = useCallback((req, _action, next) => {
    // Set by the Google Identity Services callback in public/index.html.
    // Read per-request so a token that arrives mid-journey is still picked up.
    const googleIdToken = window.googleIdToken;
    if (googleIdToken) {
      req.headers.append("x-id-token", googleIdToken);
    }
    next();
  }, []);

  // Initialize ForgeRock whenever well-known URL changes
  useEffect(() => {
    async function initConfigAndStart() {
      try {
        journeyClient = await journey({
          logger: {
            level: "warn",
          },
          config: {
            serverConfig: {
              wellknown: DEFAULT_WELLKNOWN,
            },
          },
          requestMiddleware: [
            transactionIdMiddleware,
            forwardInboundParams,
            googleIdTokenMiddleware,
          ],
        });

        const params = new URLSearchParams(window.location.search);
        const isIdpReturn =
          (params.has("code") && params.has("state")) ||
          params.has("form_post_entry");

        const nextStep = isIdpReturn
          ? await journeyClient.resume(window.location.href, {
              journey: "bcom-login",
            })
          : await journeyClient.start({ journey: "bcom-login" });

        setStep(nextStep);
        setActiveStageName(
          nextStep.type === "LoginSuccess"
            ? "LoginSuccess"
            : nextStep.getStage(),
        );
      } catch (err) {
        console.error("Fatal error", err);
        setActiveStageName(FATAL);
      }
    }
    initConfigAndStart();
  }, [
    forwardInboundParams,
    googleIdTokenMiddleware,
    transactionIdMiddleware,
    wellknownUrl,
  ]);

  async function handleRedirect(currentStep) {
    try {
      // Saves the step so resume() can continue it after the IdP returns.
      await journeyClient.redirect(currentStep);
    } catch (err) {
      handleFatalError(err);
    }
  }

  function handleStep(nextStep) {
    setStep(nextStep);
    if (nextStep.type === "LoginSuccess") {
      // const successUrl = nextStep.payload.successUrl;
      //alert(successUrl);
      // window.location.replace(successUrl);
      setActiveStageName("LoginSuccess");
      return;
    }

    setActiveStageName(nextStep.getStage());
  }

  async function handleNext() {
    try {
      const next = await journeyClient.next(step);
      handleStep(next);
    } catch (err) {
      handleFatalError(err);
    }
  }

  function handleFatalError(err) {
    console.error("Fatal error", err);
    setActiveStageName(FATAL);
  }

  function saveSettings() {
    localStorage.setItem("wellknownUrl", wellknownUrl);
    setShowSettings(false);
  }

  const ActiveStage = StageHandlers[activeStageName];

  return (
    <div className="App">
      {/* Settings icon */}
      <button
        className="settings-button"
        aria-label="Settings"
        onClick={() => setShowSettings(true)}
      >
        settings
      </button>

      {/* Settings dialog */}
      {showSettings && (
        <div className="settings-backdrop">
          <div className="settings-dialog">
            <h3>Settings</h3>
            <label>
              Well-Known URL
              <input
                type="text"
                value={wellknownUrl}
                onChange={(e) => setWellknownUrl(e.target.value)}
              />
            </label>

            <div className="settings-actions">
              <button onClick={() => setShowSettings(false)}>Cancel</button>
              <button onClick={saveSettings}>Save & Restart</button>
            </div>
          </div>
        </div>
      )}

      <div className="panel">
        {ActiveStage ? (
          <ActiveStage
            step={step}
            onNext={handleNext}
            onRedirect={handleRedirect}
          />
        ) : (
          <div>Loading…</div>
        )}
      </div>
    </div>
  );
}
