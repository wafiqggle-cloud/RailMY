import { createPortal } from "react-dom";
import React, { useState } from "react";
import {
  Download,
  WifiOff,
  CircleCheck,
  RefreshCw,
  Play,
  Smartphone,
} from "lucide-react";
import {
  useAppState,
  installApp,
  applyUpdate,
  registerOffline,
} from "./appState.js";
import { Intro, autoIntro } from "./intro/Intro";

function InstallGuide({ installed, canInstall }) {
  const [message, notify] = useState("");
  if (installed) return <p>RailMY is installed on this device.</p>;
  const ios =
    /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const android = /Android/.test(navigator.userAgent);
  return (
    <>
      {canInstall ? (
        <button
          className="primary"
          onClick={async () => {
            try {
              if ((await installApp()) === "dismissed")
                notify("Installation cancelled.");
            } catch {
              notify("Use your browser menu to install RailMY.");
            }
          }}
        >
          <Download />
          Install RailMY
        </button>
      ) : (
        <p>
          {ios ? (
            <>
              In Safari, tap <b>Share</b>, then <b>Add to Home Screen</b>. Turn
              on <b>Open as Web App</b> if shown and tap <b>Add</b>.
            </>
          ) : android ? (
            <>
              In Chrome, open the menu and choose <b>Add to Home screen</b>,
              then <b>Install</b> if available.
            </>
          ) : (
            <>
              Open RailMY in Chrome or Edge and choose <b>Install RailMY</b>{" "}
              from the address bar or browser menu if available. In Safari on
              Mac, choose <b>File</b> then <b>Add to Dock</b>.
            </>
          )}
        </p>
      )}
      {message && <p role="status">{message}</p>}
    </>
  );
}
export function AppTools({ Dialog }) {
  const { online, installed, offline, update, canInstall } = useAppState();
  const [panel, setPanel] = useState(() => (autoIntro() ? "intro" : ""));
  const close = () => setPanel("");
  const label = update
    ? "Update"
    : !online
      ? "Offline"
      : installed
        ? "App"
        : "Install";
  const Icon = update
    ? RefreshCw
    : !online
      ? WifiOff
      : installed
        ? Smartphone
        : Download;
  return (
    <>
      <button
        className={"appTools" + (!online || update ? " attention" : "")}
        aria-label={label + " · RailMY app"}
        title="RailMY app and offline access"
        onClick={() => setPanel("app")}
      >
        <Icon />
        <span>{label}</span>
      </button>
      {(panel === "intro" || panel === "replay") &&
        createPortal(
          <Intro replay={panel === "replay"} close={close} />,
          document.getElementById("root"),
        )}
      {panel === "app" &&
        createPortal(
          <Dialog
            title={installed ? "RailMY app" : "Install RailMY"}
            close={close}
          >
            <div className="appPanel">
              <InstallGuide {...{ installed, canInstall }} />
              <section>
                <h3 role="status">
                  {offline === "ready" ? (
                    <>
                      <CircleCheck />{" "}
                      {online ? "Ready for offline use" : "You’re offline"}
                    </>
                  ) : offline === "preparing" ? (
                    "Saving maps and timetables…"
                  ) : (
                    "Offline storage unavailable"
                  )}
                </h3>
                {offline === "unavailable" && (
                  <p>
                    Open the site directly in a supported browser and allow site
                    storage. Keep this tab open while offline.
                  </p>
                )}
                <p>
                  Station search, journey planning, saved trips, the 3D terrain
                  and rail diagrams use data on this device.
                </p>
                <p>
                  Live positions, street detail, address lookup and booking need
                  internet access.
                </p>
                {offline === "unavailable" &&
                  online &&
                  import.meta.env.PROD && (
                    <button className="minor" onClick={registerOffline}>
                      <RefreshCw />
                      Retry offline setup
                    </button>
                  )}
              </section>
              {update && (
                <button className="primary" onClick={applyUpdate}>
                  <RefreshCw />
                  Update and reload
                </button>
              )}
              <button className="minor" onClick={() => setPanel("replay")}>
                <Play />
                Replay intro with sound
              </button>
            </div>
          </Dialog>,
          document.getElementById("root"),
        )}
    </>
  );
}
