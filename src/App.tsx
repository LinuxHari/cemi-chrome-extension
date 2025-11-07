/// <reference types="chrome" />
import { useEffect, useState, useRef, type ChangeEvent } from "react";

const NOTIFICATION_KEY = "notificationsEnabled";

function App() {
  const [hostname, setHostname] = useState("");
  const [storedUrl, setStoredUrl] = useState(null);
  const [isBlocked, setIsBlocked] = useState(false);
  const [copyStatus, setCopyStatus] = useState("");
  const [notificationsEnabled, setNotificationsEnabled] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const copyTimerRef = useRef<number | null>(null);

  const getActiveTabInfo = async () => {
    setError("");
    setLoading(true);
    setStoredUrl(null);
    setHostname("");
    setIsBlocked(false);
    setCopyStatus("");

    try {
      const tabs = await chrome.tabs.query({
        active: true,
        lastFocusedWindow: true,
      });
      const url = tabs?.[0]?.url;

      const webUrlPattern = /^https?:\/\//i;

      if (url && webUrlPattern.test(url)) {
        const host = new URL(url).hostname;
        setHostname(host);

        const results = await chrome.storage.local.get([
          host,
          "blocklist",
          NOTIFICATION_KEY,
        ]);

        const blocklist = results.blocklist || [];

        setIsBlocked(blocklist.includes(host));

        const currentStoredUrl = results[host];
        if (currentStoredUrl) {
          setStoredUrl(currentStoredUrl);
        }

        setNotificationsEnabled(results[NOTIFICATION_KEY] === true);
      } else {
        setHostname("N/A (Not a web page)");
        const result = await chrome.storage.local.get(NOTIFICATION_KEY);
        setNotificationsEnabled(result[NOTIFICATION_KEY] === true);
      }
    } catch (err) {
      console.error(err);
      setError("Failed to fetch data.");
    } finally {
      setLoading(false);
    }
  };

  const handleClear = async () => {
    if (!hostname || hostname === "N/A (Not a web page)") return;

    try {
      await chrome.storage.local.remove(hostname);
      setStoredUrl(null);
    } catch (err) {
      console.error(err);

      setError("Failed to clear stored URL.");
    }
  };

  const handleToggleBlock = async () => {
    if (!hostname || hostname === "N/A (Not a web page)") return;

    try {
      const result = await chrome.storage.local.get("blocklist");
      let blocklist = result.blocklist || [];

      if (isBlocked) {
        blocklist = blocklist.filter((h: string) => h !== hostname);
        await chrome.storage.local.set({ blocklist });
        setIsBlocked(false);
        setError("");
      } else {
        blocklist.push(hostname);
        await chrome.storage.local.set({ blocklist });
        await chrome.storage.local.remove(hostname);
        setStoredUrl(null);
        setIsBlocked(true);
        setError("");
      }
    } catch (err) {
      console.error(err);

      setError(`Failed to ${isBlocked ? "unblock" : "block"} tracking.`);
    }
  };

  const handleCopy = async () => {
    if (!storedUrl) return;

    if (copyTimerRef.current) {
      clearTimeout(copyTimerRef.current);
    }

    try {
    if (!storedUrl) return;

    await navigator.clipboard.writeText(storedUrl);

    setCopyStatus("Copied!");
    copyTimerRef.current = setTimeout(() => {
      setCopyStatus("");
      copyTimerRef.current = null;
    }, 2000) as unknown as number;
  } catch (err) {
    console.error("Failed to copy text using Clipboard API:", err);
    setCopyStatus("Copy Failed");
    copyTimerRef.current = setTimeout(() => {
      setCopyStatus("");
      copyTimerRef.current = null;
    }, 2000) as unknown as number;
  }
  };

  const handleToggleNotifications = async (
    e: ChangeEvent<HTMLInputElement>
  ) => {
    const isChecked = e.target.checked;
    try {
      await chrome.storage.local.set({ [NOTIFICATION_KEY]: isChecked });
      setNotificationsEnabled(isChecked);
    } catch (err) {
      console.error(err);
      setError("Failed to save notification preference.");
    }
  };

  useEffect(() => {
    getActiveTabInfo();

    return () => {
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-40 w-80 p-5 text-gray-500">
        Loading...
      </div>
    );
  }

  return (
    <div className="flex flex-col w-80 p-4 bg-white">
      <h3 className="text-lg font-bold mb-3 text-blue-600">
        📌 Last Page Tracker
      </h3>

      <div className="flex items-center justify-between mb-4 p-2 bg-gray-100 rounded">
        <label
          htmlFor="notification-toggle"
          className="text-sm font-semibold text-gray-700 cursor-pointer"
        >
          Show "Continue" Notifications
        </label>
        <input
          id="notification-toggle"
          type="checkbox"
          checked={notificationsEnabled}
          onChange={handleToggleNotifications}
          className="h-4 w-4 text-blue-600 border-gray-300 rounded"
        />
      </div>

      <div className="mb-4">
        <p className="font-semibold text-gray-700">Current Site:</p>
        <p className="truncate text-sm text-gray-600">{hostname}</p>
      </div>

      {hostname !== "N/A (Not a web page)" && (
        <div
          className={`p-3 rounded-lg border mb-4 ${
            isBlocked
              ? "bg-red-50 border-red-200"
              : "bg-green-50 border-green-200"
          }`}
        >
          <p className="font-semibold text-gray-700 mb-1">Tracking Status:</p>
          <p
            className={`text-sm font-medium ${
              isBlocked ? "text-red-800" : "text-green-800"
            }`}
          >
            {isBlocked ? "Tracking Blocked" : "Tracking Active"}
          </p>
          <button
            onClick={handleToggleBlock}
            className={`mt-3 w-full py-1.5 text-sm font-semibold text-white rounded shadow-md transition-colors ${
              isBlocked
                ? "bg-green-600 hover:bg-green-700"
                : "bg-red-600 hover:bg-red-700"
            }`}
          >
            {isBlocked ? "Re-enable Tracking" : "Block Tracking for this Site"}
          </button>
        </div>
      )}

      {!isBlocked && (
        <div className="mb-4 p-3 bg-blue-50 rounded-lg border border-blue-100">
          <p className="font-semibold text-gray-700 mb-1">Last Page Saved:</p>
          {storedUrl ? (
            <>
              <div className="flex items-center justify-between">
                <a
                  className="truncate text-sm font-medium text-blue-800 break-all w-4/5 hover:underline"
                  href={storedUrl}
                  title={storedUrl}
                  target="_blank"
                >
                  {storedUrl}
                </a>
                <button
                  onClick={handleCopy}
                  className={`p-1.5 text-xs font-semibold rounded transition-all ml-2 ${
                    copyStatus === "Copied!"
                      ? "bg-green-500 text-white"
                      : "bg-gray-200 text-gray-700 hover:bg-gray-300"
                  }`}
                  title="Copy URL"
                >
                  {copyStatus || "Copy"}
                </button>
              </div>

              <button
                onClick={handleClear}
                className="mt-3 w-full py-1.5 text-sm font-semibold text-white bg-red-500 rounded hover:bg-red-600 transition-colors shadow-md"
              >
                Clear Stored Link
              </button>
            </>
          ) : (
            <p className="text-sm text-gray-500 italic">
              No specific page tracked for this site.
            </p>
          )}
        </div>
      )}

      {error && (
        <p className="text-xs text-red-500 mt-2 p-1 border border-red-200 rounded">
          {error}
        </p>
      )}
    </div>
  );
}

export default App;
