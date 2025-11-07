const NOTIFICATION_KEY = 'notificationsEnabled'; 

chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
  if (changeInfo.status !== 'complete' && !changeInfo.url) {
      return;
  }
  
  const currentUrl = changeInfo.url || tab.url;
  
  try {
    const webUrlPattern = /^https?:\/\//i;
    if (!currentUrl || !webUrlPattern.test(currentUrl)) {
        return;
    }
    
    const urlObj = new URL(currentUrl);
    const host = urlObj.hostname;
    const protocol = urlObj.protocol;

    const storageResults = await chrome.storage.local.get([host, 'blocklist', NOTIFICATION_KEY]);    
    const blocklist = storageResults.blocklist || [];
    const notificationsEnabled = storageResults[NOTIFICATION_KEY] === true; 

    if (blocklist.includes(host)) {
        return; 
    }
    
    const storedUrl = storageResults[host];
    const homepageUrl = `${protocol}//${host}/`;

    if (notificationsEnabled && storedUrl && storedUrl !== currentUrl) {
        if (currentUrl === homepageUrl || currentUrl === `${protocol}//${host}`) {
            chrome.notifications.create(`resume-${tabId}`, {
                type: 'basic',
                iconUrl: 'icons/icon128.png',
                title: `Welcome back to ${host}`,
                message: `Continue where you left off at: ${storedUrl.substring(0, 50)}...`,
                buttons: [{ title: 'Go to last page' }]
            });
        }
    } 
    
    if (currentUrl !== homepageUrl && currentUrl !== `${protocol}//${host}`) {
      await chrome.storage.local.set({ [host]: currentUrl });
    }

  } catch (e) {
    console.error("Error processing tab update in background script:", e);
  }
});

chrome.notifications.onButtonClicked.addListener((notificationId, buttonIndex) => {
    if (notificationId.startsWith('resume-')) {
        const tabId = parseInt(notificationId.split('-')[1]);
        if (buttonIndex === 0) {
            chrome.tabs.get(tabId, (tab) => {
                if (tab && tab.url) {
                    try {
                        const host = new URL(tab.url).hostname;
                        chrome.storage.local.get([host], (result) => {
                            const storedUrl = result[host];
                            if (storedUrl) {
                                chrome.tabs.update(tabId, { url: storedUrl });
                            }
                        });
                    } catch (e) {
                        console.error("Error navigating from notification:", e);
                    }
                }
            });
        }
        chrome.notifications.clear(notificationId);
    }
});