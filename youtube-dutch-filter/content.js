(function () {
  "use strict";

  const DUTCH_KEYWORDS = [
    "de", "het", "een", "en", "van", "in", "is", "dat", "op", "te",
    "voor", "met", "niet", "zijn", "aan", "dit", "ook", "maar", "bij",
    "nog", "uit", "wel", "geen", "kan", "moet", "wat", "naar", "als",
    "dan", "hun", "tot", "hoe", "wie", "waar", "wordt", "heeft", "deze",
    "meer", "over", "zou", "hun", "ons", "veel", "twee", "onder", "heel",
    "door", "werd", "hier", "daar", "omdat", "tussen", "nieuwe", "andere",
    "grote", "eerste", "goed", "lang", "eigen", "laatste", "alleen",
    "nooit", "altijd", "iets", "alles", "niets", "mensen", "jaar",
    "tijd", "dag", "werk", "leven", "land", "huis", "stad", "wereld",
    "nederland", "nederlands", "vlaams", "vlaanderen", "hollands",
    "amsterdam", "rotterdam", "utrecht", "den haag", "belgie", "België",
    "leren", "taal", "woorden", "spreken", "begrijpen", "oefenen",
    "les", "cursus", "grammatica", "uitspraak", "woordenschat",
    "luisteren", "schrijven", "lezen", "oefening",
    "je", "jij", "hij", "zij", "wij", "jullie", "ik", "mij",
    "hebben", "worden", "kunnen", "moeten", "willen", "zullen", "mogen",
    "gaan", "komen", "maken", "zien", "geven", "nemen", "staan", "vinden",
    "laten", "houden", "beginnen", "denken", "weten", "zeggen",
    "af", "toe", "zo", "er", "nu", "toch", "al", "dus", "eens",
    "erg", "vaak", "soms", "misschien", "waarschijnlijk", "eigenlijk",
    "natuurlijk", "zeker", "ongeveer"
  ];

  const DUTCH_UNIQUE_PATTERNS = [
    /\b(ij|ei)\w+/i,
    /\w+(ijk|heid|schap|baar|ling|nis|tie|atie)\b/i,
    /\b(ge\w+d|ge\w+t|ge\w+en)\b/i,
    /\bhet\s+\w+/i,
    /\b(een|de|het)\s+\w+/i,
    /\bwaar(om|door|mee|voor|naar|over|bij|aan|in|uit|op)\b/i,
  ];

  const DUTCH_CHANNEL_INDICATORS = [
    "nl", "nederland", "dutch", "nederlands", "vlaams",
    "hollands", "npo", "rtl", "sbs", "nos", "nrc",
    "volkskrant", "telegraaf", "ad.nl", "nu.nl",
  ];

  let enabled = true;
  let strictMode = false;
  let hiddenCount = 0;
  let totalCount = 0;

  chrome.storage.sync.get(["ytdf_enabled", "ytdf_strict"], (result) => {
    enabled = result.ytdf_enabled !== false;
    strictMode = result.ytdf_strict === true;
    if (enabled) filterVideos();
  });

  chrome.storage.onChanged.addListener((changes) => {
    if (changes.ytdf_enabled) {
      enabled = changes.ytdf_enabled.newValue;
      if (enabled) {
        filterVideos();
      } else {
        showAllVideos();
      }
    }
    if (changes.ytdf_strict) {
      strictMode = changes.ytdf_strict.newValue;
      if (enabled) {
        showAllVideos();
        filterVideos();
      }
    }
  });

  function calculateDutchScore(text) {
    if (!text) return 0;
    const lower = text.toLowerCase();
    const words = lower.split(/[\s\-_,.:;!?'"()\[\]{}|/\\]+/).filter(Boolean);
    if (words.length === 0) return 0;

    let score = 0;
    let matchedWords = 0;

    for (const word of words) {
      if (DUTCH_KEYWORDS.includes(word)) {
        matchedWords++;
        score += 2;
      }
    }

    for (const pattern of DUTCH_UNIQUE_PATTERNS) {
      if (pattern.test(lower)) {
        score += 3;
      }
    }

    const dutchRatio = matchedWords / words.length;
    if (dutchRatio > 0.3) score += 10;
    else if (dutchRatio > 0.15) score += 5;

    return score;
  }

  function isDutchChannel(channelName) {
    if (!channelName) return false;
    const lower = channelName.toLowerCase();
    return DUTCH_CHANNEL_INDICATORS.some((indicator) =>
      lower.includes(indicator)
    );
  }

  function isLikelyDutch(titleText, channelText) {
    const titleScore = calculateDutchScore(titleText);
    const channelBonus = isDutchChannel(channelText) ? 10 : 0;
    const totalScore = titleScore + channelBonus;

    const threshold = strictMode ? 8 : 4;
    return totalScore >= threshold;
  }

  function getVideoElements() {
    return document.querySelectorAll(
      [
        "ytd-rich-item-renderer",
        "ytd-video-renderer",
        "ytd-compact-video-renderer",
        "ytd-grid-video-renderer",
        "ytd-reel-item-renderer",
      ].join(",")
    );
  }

  function getTextContent(element, selectors) {
    for (const selector of selectors) {
      const el = element.querySelector(selector);
      if (el && el.textContent.trim()) {
        return el.textContent.trim();
      }
    }
    return "";
  }

  function filterVideos() {
    if (!enabled) return;

    const videos = getVideoElements();
    hiddenCount = 0;
    totalCount = 0;

    videos.forEach((video) => {
      if (video.dataset.ytdfProcessed === "1") return;
      video.dataset.ytdfProcessed = "1";
      totalCount++;

      const title = getTextContent(video, [
        "#video-title",
        "#video-title-link",
        "a#video-title",
        ".title",
        "h3",
      ]);

      const channel = getTextContent(video, [
        "#channel-name",
        "ytd-channel-name",
        ".ytd-channel-name",
        "#text.ytd-channel-name",
        "a.yt-formatted-string[href*='/@']",
        "a.yt-formatted-string[href*='/channel/']",
      ]);

      const dutch = isLikelyDutch(title, channel);

      if (!dutch) {
        video.classList.add("ytdf-hidden");
        hiddenCount++;
      }
    });

    updateBadge();
  }

  function showAllVideos() {
    document.querySelectorAll(".ytdf-hidden").forEach((el) => {
      el.classList.remove("ytdf-hidden");
    });
    document.querySelectorAll("[data-ytdf-processed]").forEach((el) => {
      delete el.dataset.ytdfProcessed;
    });
    hiddenCount = 0;
  }

  function updateBadge() {
    chrome.storage.sync.set({
      ytdf_hidden: hiddenCount,
      ytdf_total: totalCount,
    });
  }

  const observer = new MutationObserver(() => {
    if (enabled) {
      requestAnimationFrame(filterVideos);
    }
  });

  observer.observe(document.body, {
    childList: true,
    subtree: true,
  });

  let lastUrl = location.href;
  setInterval(() => {
    if (location.href !== lastUrl) {
      lastUrl = location.href;
      showAllVideos();
      if (enabled) filterVideos();
    }
  }, 1000);

  filterVideos();
})();
