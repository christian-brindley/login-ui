import { useEffect, useState } from "react";
import { v4 as uuid } from "uuid";
import { journey } from "@forgerock/journey-client";
import { WebAuthn, WebAuthnStepType } from "@forgerock/journey-client/webauthn";

import LoginStart from "./stages/login/LoginStart";
import LoginEmail from "./stages/login/LoginEmail";
import LoginPassword from "./stages/login/LoginPassword";
import LoginEmailOTP from "./stages/login/LoginEmailOTP";
import LoginSocial from "./stages/login/LoginSocial";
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
  LoginSocial,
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

  const rootTransactionId = getRootTransactionId();
  let authRequestNumber = 0;

  const transactionIdMiddleware = (req, _action, next) => {
    authRequestNumber += 1;
    req.headers.append(
      "x-forgerock-transactionid",
      `${rootTransactionId}-request-${authRequestNumber}`,
    );
    next();
  };

  const forwardedKeys = new Set([
    "goto",
    "gotoOnFail",
    "authIndexType",
    "authIndexValue",
    "suspendedId",
    "noSession",
    "ForceAuth",
    "locale",
  ]);

  const inboundParams = new URLSearchParams(window.location.search);

  const forwardInboundParams = (req, action, next) => {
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
  };

  const googleIdTokenMiddleware = (req, _action, next) => {
    // Set by the Google Identity Services callback in public/index.html.
    // Read per-request so a token that arrives mid-journey is still picked up.
    const googleIdToken = window.googleIdToken;
    if (googleIdToken) {
      req.headers.append("x-id-token", googleIdToken);
    }
    next();
  };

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

        startJourney();
      } catch (err) {
        handleFatalError(err);
      }
    }
    initConfigAndStart();
  }, [wellknownUrl]);

  async function startJourney() {
    try {
      const params = new URLSearchParams(window.location.search);
      const isIdpReturn =
        (params.has("code") && params.has("state")) ||
        params.has("form_post_entry");

      const nextStep = isIdpReturn
        ? await journeyClient.resume(window.location.href, {
            journey: "BCOM - Login",
          })
        : await journeyClient.start({ journey: "BCOM - Login" });

      handleStep(nextStep);
    } catch (err) {
      handleFatalError(err);
    }
  }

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
