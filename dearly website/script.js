(() => {
  "use strict";

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const toast = (message) => {
    const el = $("#toast");
    el.textContent = message;
    el.classList.add("show");
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => el.classList.remove("show"), 2600);
  };

  let previewScale = 1;
  let currentLetterId = null;
  let currentManagementToken = null;
  let currentEnvelope = null;

  async function api(endpoint, body) {
    const response = await fetch(`/api/${endpoint}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      cache: "no-store",
      body: JSON.stringify(body)
    });
    let result;
    try {
      result = await response.json();
    } catch {
      throw new Error("The Dearly server returned an invalid response.");
    }
    if (!response.ok) throw new Error(result.error || "The Dearly request failed.");
    return result;
  }

  const menuToggle = $("#menuToggle");
  menuToggle.addEventListener("click", () => {
    const open = $("#mainNav").classList.toggle("open");
    menuToggle.setAttribute("aria-expanded", String(open));
  });
  $$("#mainNav a").forEach((link) => link.addEventListener("click", () => {
    $("#mainNav").classList.remove("open");
    menuToggle.setAttribute("aria-expanded", "false");
  }));

  $$("[data-go-create]").forEach((button) => button.addEventListener("click", () => {
    if (button.dataset.theme) setTheme(button.dataset.theme);
    $("#createDialog").showModal();
  }));
  $$(".close-editor").forEach((button) => button.addEventListener("click", () => $("#createDialog").close()));
  $$(".close-share").forEach((button) => button.addEventListener("click", () => $("#shareDialog").close()));
  $$(".close-open").forEach((button) => button.addEventListener("click", () => $("#openDialog").close()));
  $(".close-manage").addEventListener("click", () => $("#manageDialog").close());
  $(".close-letter-link").addEventListener("click", () => $("#letterLinkDialog").close());
  $$(".close-privacy").forEach((button) => button.addEventListener("click", () => $("#privacyDialog").close()));
  $("[data-open-privacy]").addEventListener("click", () => $("#privacyDialog").showModal());

  function setTheme(theme) {
    $$("#themePicker .theme-swatch").forEach((button) => button.classList.toggle("active", button.dataset.theme === theme));
    const preview = $("#letterPreview");
    preview.className = preview.className.replace(/\btheme-[^\s]+/g, "").trim();
    preview.classList.add(`theme-${theme}`);
  }
  $$("#themePicker .theme-swatch").forEach((button) => button.addEventListener("click", () => setTheme(button.dataset.theme)));

  $$("#fontPicker button").forEach((button) => button.addEventListener("click", () => {
    $$("#fontPicker button").forEach((item) => item.classList.remove("active"));
    button.classList.add("active");
    const preview = $("#letterPreview");
    preview.className = preview.className.replace(/\bfont-[^\s]+/g, "").trim();
    preview.classList.add(`font-${button.dataset.font}`);
  }));

  $$("#stickerPicker button").forEach((button) => button.addEventListener("click", () => {
    $$("#stickerPicker button").forEach((item) => item.classList.remove("active"));
    button.classList.add("active");
    $(".letter-decor").textContent = button.dataset.sticker;
  }));
  $("#envelopeInput").addEventListener("input", (event) => {
    document.documentElement.style.setProperty("--letter-envelope", event.target.value);
  });

  ["recipientInput", "senderInput", "titleInput", "letterContent"].forEach((id) => {
    $(`#${id}`).addEventListener("input", () => {
      $("#previewRecipient").textContent = $("#recipientInput").value.trim() || "you";
      $("#previewSender").textContent = $("#senderInput").value.trim() || "Yours";
      $("#previewTitle").textContent = $("#titleInput").value.trim() || "For everything we've shared";
    });
  });

  $("#inkInput").addEventListener("input", (event) => {
    $("#letterPreview").style.color = event.target.value;
  });
  $("#togglePassword").addEventListener("click", (event) => {
    const input = $("#passwordInput");
    input.type = input.type === "password" ? "text" : "password";
  });
  $("#unlockEye").addEventListener("click", () => {
    const input = $("#unlockPassword");
    input.type = input.type === "password" ? "text" : "password";
  });
  $("#passwordInput").addEventListener("input", (event) => {
    const value = event.target.value;
    const strength = $("#passwordStrength");
    const score = (value.length >= 8 ? 1 : 0) + (/[A-Z]/.test(value) && /[a-z]/.test(value) ? 1 : 0) + (/[^A-Za-z0-9]/.test(value) || /\d/.test(value) ? 1 : 0);
    strength.className = "password-strength";
    if (!value) strength.textContent = "Required — share this password with the recipient separately.";
    else if (score < 2) { strength.textContent = "Weak — use 8+ characters."; strength.classList.add("weak"); }
    else if (score < 3) strength.textContent = "Good — a stronger mix is even better.";
    else { strength.textContent = "Strong password."; strength.classList.add("strong"); }
  });

  $("#zoomOut").addEventListener("click", () => { previewScale = Math.max(.75, previewScale - .1); $("#letterPreview").style.transform = `scale(${previewScale})`; });
  $("#zoomIn").addEventListener("click", () => { previewScale = Math.min(1.25, previewScale + .1); $("#letterPreview").style.transform = `scale(${previewScale})`; });

  function bytesToBase64(bytes) {
    let binary = "";
    const chunkSize = 0x8000;
    for (let offset = 0; offset < bytes.length; offset += chunkSize) {
      binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
    }
    return btoa(binary);
  }
  const base64ToBytes = (value) => Uint8Array.from(atob(value), (character) => character.charCodeAt(0));
  function randomBytes(length) {
    return crypto.getRandomValues(new Uint8Array(length));
  }
  async function deriveKey(password, salt, iterations = 210000) {
    const encoder = new TextEncoder();
    const material = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveKey"]);
    return crypto.subtle.deriveKey(
      { name: "PBKDF2", salt, iterations, hash: "SHA-256" },
      material,
      { name: "AES-GCM", length: 256 },
      false,
      ["encrypt", "decrypt"]
    );
  }
  async function encryptPayload(payload, password) {
    const salt = randomBytes(16);
    const iv = randomBytes(12);
    const key = await deriveKey(password, salt);
    const ciphertext = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(JSON.stringify(payload)));
    return {
      key,
      envelope: {
        ciphertext: bytesToBase64(new Uint8Array(ciphertext)),
        salt: bytesToBase64(salt),
        iv: bytesToBase64(iv),
        iterations: 210000
      }
    };
  }
  async function decryptPayload(envelope, password) {
    const key = await deriveKey(password, base64ToBytes(envelope.salt), envelope.iterations || 210000);
    const plaintext = await crypto.subtle.decrypt({ name: "AES-GCM", iv: base64ToBytes(envelope.iv) }, key, base64ToBytes(envelope.ciphertext));
    return JSON.parse(new TextDecoder().decode(plaintext));
  }
  function secureToken() {
    return bytesToBase64(randomBytes(32)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
  }
  function validateLetter() {
    if (!$("#senderInput").value.trim()) return "Please add your name.";
    if (!$("#recipientInput").value.trim()) return "Please add the recipient's name.";
    if (!$("#titleInput").value.trim()) return "Please give the letter a title.";
    if (!$("#letterContent").value.trim()) return "Write a few words before publishing.";
    const password = $("#passwordInput").value;
    if (!password) return "Create a password so only the intended recipient can read this letter.";
    if (password !== $("#confirmPasswordInput").value) return "The passwords do not match.";
    if (password.length < 8) return "Use at least 8 characters for the password.";
    return "";
  }

  $("#publishButton").addEventListener("click", async () => {
    const error = validateLetter();
    if (error) { toast(error); return; }
    const button = $("#publishButton");
    button.disabled = true;
    button.textContent = "Encrypting…";
    try {
      const password = $("#passwordInput").value;
      const managementToken = secureToken();
      const payload = {
        sender: $("#senderInput").value.trim(),
        recipient: $("#recipientInput").value.trim(),
        title: $("#titleInput").value.trim(),
        content: $("#letterContent").value.trim(),
        theme: $("#letterPreview").className.match(/theme-[^\s]+/)?.[0].replace("theme-", "") || "classic",
        font: $("#letterPreview").className.match(/font-[^\s]+/)?.[0].replace("font-", "") || "serif",
        ink: $("#inkInput").value,
        occasion: $("#occasionInput").value,
        sticker: $("#stickerPicker .active")?.dataset.sticker || "♡",
        envelopeColor: $("#envelopeInput").value,
        createdAt: new Date().toISOString()
      };
      const { envelope } = await encryptPayload(payload, password);
      envelope.passwordProtected = Boolean(password);
      envelope.revoked = false;
      const created = await api("letters-create", {
        ciphertext: envelope.ciphertext,
        salt: envelope.salt,
        iv: envelope.iv,
        iterations: envelope.iterations,
        passwordProtected: envelope.passwordProtected,
        managementToken
      });
      if (!/^[a-f0-9]{36}$/.test(created.shareId || "")) {
        throw new Error("The server returned an invalid letter response.");
      }
      const shareId = created.shareId;
      await api("letters-complete", { shareId, managementToken });

      envelope.shareId = shareId;
      currentLetterId = shareId;
      currentManagementToken = managementToken;
      const url = new URL(window.location.href);
      url.search = "";
      url.hash = `letter=${shareId}`;
      $("#shareUrl").value = url.toString();
      const managementUrl = new URL(window.location.href);
      managementUrl.search = "";
      managementUrl.hash = `manage=${shareId}&token=${managementToken}`;
      $("#managementUrl").value = managementUrl.toString();
      $("#shareDialog").showModal();
      $("#createDialog").close();
      generateQr(url.toString());
      saveMemory(payload, envelope, shareId, url.toString());
      toast("Your letter was published.");
    } catch (error) {
      console.error(error);
      toast(error.message || "Could not publish the letter. Please try again later.");
    } finally {
      button.disabled = false;
      button.textContent = "Publish letter";
    }
  });

  function generateQr(text) {
    const container = $("#qrCode");
    container.replaceChildren();
    if (!window.QRCode) {
      console.error("The QR code library did not load.");
      toast("QR codes are temporarily unavailable. Copy the private link instead.");
      return;
    }
    try {
      new window.QRCode(container, {
        text,
        width: 170,
        height: 170,
        colorDark: "#4b3d38",
        colorLight: "#fffdf8"
      });
    } catch (error) {
      console.error("Could not generate the QR code.", error);
      toast("Could not generate the QR code. Copy the private link instead.");
    }
  }
  $("#downloadQr").addEventListener("click", () => {
    const canvas = $("#qrCode canvas");
    if (!canvas) {
      toast("The QR code is unavailable. Copy the private link instead.");
      return;
    }
    const link = document.createElement("a");
    link.download = "dearly-letter.png";
    link.href = canvas.toDataURL("image/png");
    link.click();
  });
  $("#copyLink").addEventListener("click", async () => {
    try { await navigator.clipboard.writeText($("#shareUrl").value); toast("Private link copied."); }
    catch { $("#shareUrl").select(); document.execCommand("copy"); toast("Private link copied."); }
  });
  $("#copyManagementLink").addEventListener("click", async () => {
    try { await navigator.clipboard.writeText($("#managementUrl").value); toast("Creator link copied. Keep it private."); }
    catch { $("#managementUrl").select(); document.execCommand("copy"); toast("Creator link copied. Keep it private."); }
  });
  $("#nativeShare").addEventListener("click", async () => {
    if (navigator.share) await navigator.share({ title: "A letter from Dearly", text: "A special letter is waiting for you.", url: $("#shareUrl").value });
    else toast("Use Copy Link to share this letter.");
  });
  $("#revokeLetter").addEventListener("click", async () => {
    if (!confirm("Revoke this link? It will no longer open.")) return;
    try {
      await updateLetterManagement(true);
    } catch (error) {
      toast(`Could not revoke the link: ${error.message}`);
      return;
    }
    $("#shareUrl").value = "";
    toast("Share link revoked.");
  });
  $("#manageRevokeButton").addEventListener("click", async () => {
    if (!confirm("Revoke this letter? Its sharing link will stop working.")) return;
    const button = $("#manageRevokeButton");
    button.disabled = true;
    try {
      await updateLetterManagement(true);
      $("#manageStatus").textContent = "This letter has been revoked.";
      toast("Letter revoked.");
    } catch (error) {
      button.disabled = false;
      toast(`Could not revoke the letter: ${error.message}`);
    }
  });

  async function updateLetterManagement(revoke) {
    if (!currentLetterId || !currentManagementToken) throw new Error("The private creator link is incomplete.");
    await api("letters-manage", {
      action: revoke ? "revoke" : "release",
      shareId: currentLetterId,
      managementToken: currentManagementToken
    });
  }

  function saveMemory(payload, envelope, shareId, url) {
    const memories = JSON.parse(localStorage.getItem("dearlyMemories") || "[]");
    const fragment = new URL(url).hash;
    const key = new URLSearchParams(fragment.replace(/^#/, "")).get("key");
    memories.unshift({
      shareId,
      key,
      title: payload.title,
      sender: payload.sender,
      recipient: payload.recipient,
      theme: payload.theme,
      createdAt: envelope.createdAt || payload.createdAt
    });
    localStorage.setItem("dearlyMemories", JSON.stringify(memories.slice(0, 50)));
    renderMemories();
  }
  function renderMemories() {
    const memories = JSON.parse(localStorage.getItem("dearlyMemories") || "[]");
    if (!memories.length) {
      $("#memoryList").innerHTML = `<div class="memory-empty"><p>No letters kept here yet.</p><button class="button primary" data-go-create>Write your first letter</button></div>`;
      $("#memoryList [data-go-create]").addEventListener("click", () => $("#createDialog").showModal());
      return;
    }
    $("#memoryList").innerHTML = memories.map((memory) => `
      <article class="memory-card"><p>${new Date(memory.createdAt).toLocaleDateString()}</p><h3>${escapeHtml(memory.title)}</h3><p>${memory.recipient && memory.sender ? `For ${escapeHtml(memory.recipient)} · from ${escapeHtml(memory.sender)}` : "Letter details stay encrypted."}</p><button data-reopen="${escapeHtml(memory.shareId)}" data-key="${escapeHtml(memory.key || "")}">Open letter →</button> <button data-delete-memory="${escapeHtml(memory.shareId)}">Delete saved copy</button></article>
    `).join("");
    $$("[data-reopen]").forEach((button) => button.addEventListener("click", () => openLetterPage(button.dataset.reopen, button.dataset.key || null)));
    $$("[data-delete-memory]").forEach((button) => button.addEventListener("click", async () => {
      if (!confirm("Remove this letter from your saved memories?")) return;
      const shareId = button.dataset.deleteMemory;
      const remaining = memories.filter((memory) => memory.shareId !== shareId);
      localStorage.setItem("dearlyMemories", JSON.stringify(remaining));
      renderMemories();
      toast("Saved copy removed.");
    }));
  }
  function escapeHtml(value) {
    const div = document.createElement("div");
    div.textContent = value;
    return div.innerHTML;
  }

  $("[data-open-share]").addEventListener("click", () => {
    $("#letterLinkInput").value = "";
    $("#letterLinkError").textContent = "";
    $("#letterLinkDialog").showModal();
    setTimeout(() => $("#letterLinkInput").focus(), 50);
  });

  $("#pasteLetterLink").addEventListener("click", async () => {
    try {
      const value = await navigator.clipboard.readText();
      $("#letterLinkInput").value = value;
      $("#letterLinkError").textContent = "";
    } catch {
      $("#letterLinkError").textContent = "Clipboard access is unavailable. Paste the link into the box.";
    }
  });

  $("#letterLinkForm").addEventListener("submit", (event) => {
    event.preventDefault();
    const value = $("#letterLinkInput").value.trim();
    if (!value) {
      $("#letterLinkError").textContent = "Please paste a Dearly letter link.";
      return;
    }
    try {
      const url = new URL(value);
      const params = new URLSearchParams(url.hash.replace(/^#/, ""));
      const shareId = params.get("letter");
      if (!/^[a-f0-9]{36}$/.test(shareId || "")) throw new Error();
      $("#letterLinkDialog").close();
      openLetterPage(shareId, params.get("key"));
    } catch {
      $("#letterLinkError").textContent = "That does not look like a valid Dearly letter link.";
    }
  });

  async function openLetterPage(shareId, fragmentKey = null) {
    if (!shareId) { toast("A letter link is incomplete."); return; }
    try {
      const envelope = await api("letters-read", { shareId });
      envelope.shareId = shareId;
      currentEnvelope = envelope;
      $("#openDialog").showModal();
      $("#sealedView").hidden = false;
      $("#revealedLetter").hidden = true;
      $("#unlockPassword").value = "";
      $("#unlockError").textContent = "";
      $("#unlockForm").querySelector("button[type='submit']").textContent = envelope.passwordProtected ? "Unlock Letter" : "Open Letter";
      if (!envelope.passwordProtected && fragmentKey) $("#unlockPassword").value = fragmentKey;
    } catch (error) {
      console.error("Could not retrieve the shared letter.", error);
      toast(error.message || "This letter is unavailable, revoked, or not released yet.");
    }
  }

  async function openManagementPage(shareId, token) {
    if (!/^[a-f0-9]{36}$/.test(shareId || "") || !/^[A-Za-z0-9_-]{43}$/.test(token || "")) {
      toast("That private creator link is incomplete or invalid.");
      return;
    }
    currentLetterId = shareId;
    currentManagementToken = token;
    $("#manageStatus").textContent = "Checking your private access…";
    $("#manageRevokeButton").disabled = true;
    $("#manageDialog").showModal();
    try {
      const management = await api("letters-manage", {
        action: "status",
        shareId,
        managementToken: token
      });
      const revoked = Boolean(management.revoked);
      const unavailable = management.status !== "published";
      $("#manageRevokeButton").disabled = revoked;
      $("#manageStatus").textContent = revoked
        ? "This letter has been revoked."
        : unavailable
          ? "This letter is not ready yet."
          : "Your letter is available to open now.";
    } catch (error) {
      $("#manageStatus").textContent = error.message || "This private creator link is invalid or unavailable.";
    }
  }

  $("#unlockForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!currentEnvelope) return;
    const attemptsKey = `dearlyAttempts:${currentEnvelope.shareId || "letter"}`;
    const attempts = JSON.parse(sessionStorage.getItem(attemptsKey) || '{"count":0,"until":0}');
    if (attempts.until > Date.now()) {
      $("#unlockError").textContent = "Too many attempts. Please wait 15 minutes.";
      return;
    }
    const password = currentEnvelope.passwordProtected ? $("#unlockPassword").value : ($("#unlockPassword").value || new URLSearchParams(location.hash.replace(/^#/, "")).get("key"));
    if (!password) { $("#unlockError").textContent = "Please enter the secret password."; return; }
    try {
      const payload = await decryptPayload(currentEnvelope, password);
      sessionStorage.removeItem(attemptsKey);
      if (payload.envelopeColor) document.documentElement.style.setProperty("--letter-envelope", payload.envelopeColor);
      $("#openingEnvelope").style.setProperty("--letter-envelope", payload.envelopeColor || "#cfa99f");
      $("#openingEnvelope").classList.add("opening");
      setTimeout(() => revealLetter(payload), 900);
    } catch {
      attempts.count = (attempts.count || 0) + 1;
      if (attempts.count >= 5) {
        attempts.until = Date.now() + 15 * 60 * 1000;
        attempts.count = 0;
      }
      sessionStorage.setItem(attemptsKey, JSON.stringify(attempts));
      $("#unlockError").textContent = "That secret did not match. Please try again.";
    }
  });
  function revealLetter(payload) {
    $("#sealedView").hidden = true;
    const revealed = $("#revealedLetter");
    revealed.hidden = false;
    revealed.className = `revealed-letter theme-${payload.theme || "classic"} font-${payload.font || "serif"}`;
    revealed.innerHTML = `
      <p class="eyebrow">A letter from ${escapeHtml(payload.sender)}</p>
      <h2>${escapeHtml(payload.title)}</h2>
      ${payload.occasion ? `<p class="eyebrow">${escapeHtml(payload.occasion)}</p>` : ""}
      <p>My dearest ${escapeHtml(payload.recipient)},</p>
      <div class="content">${escapeHtml(payload.content)}</div>
      <p>With all my heart,<br><strong>${escapeHtml(payload.sender)}</strong></p>
      <div class="reaction-row"><button data-reaction="Loved it">❤️ Loved it</button><button data-reaction="This means a lot">🥹 This means a lot</button><button data-reaction="Thank you">🌷 Thank you</button><button data-reaction="Replay">↻ Replay opening</button></div>
    `;
    $$("[data-reaction]", revealed).forEach((button) => button.addEventListener("click", () => {
      if (button.dataset.reaction === "Replay") replayOpening(payload);
      else toast(`Reaction sent: ${button.dataset.reaction}`);
    }));
  }
  function replayOpening(payload) {
    $("#revealedLetter").hidden = true;
    $("#sealedView").hidden = false;
    $("#openingEnvelope").classList.remove("opening");
    setTimeout(() => $("#openingEnvelope").classList.add("opening"), 100);
    setTimeout(() => revealLetter(payload), 1900);
  }

  const hashParams = new URLSearchParams(location.hash.replace(/^#/, ""));
  if (hashParams.get("manage")) {
    openManagementPage(hashParams.get("manage"), hashParams.get("token"));
  } else if (hashParams.get("letter")) {
    openLetterPage(hashParams.get("letter"), hashParams.get("key"));
  }

  // Optional ambient audio using generated tones so no external licensed audio is required.
  let audioContext = null;
  let ambientNodes = [];
  let ambientGain = null;
  let ambientPlaying = false;
  function stopAmbient() {
    ambientNodes.forEach((node) => { try { node.stop?.(); node.disconnect?.(); } catch {} });
    ambientNodes = [];
    ambientGain = null;
    ambientPlaying = false;
  }
  function startAmbient(type) {
    stopAmbient();
    if (type === "silence") return;
    audioContext ||= new (window.AudioContext || window.webkitAudioContext)();
    const gain = audioContext.createGain();
    gain.gain.value = Number($("#volumeControl").value);
    ambientGain = gain;
    gain.connect(audioContext.destination);
    const bufferSize = 2 * audioContext.sampleRate;
    const noiseBuffer = audioContext.createBuffer(1, bufferSize, audioContext.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = (Math.random() * 2 - 1) * (type === "rain" ? .12 : .22);
    const source = audioContext.createBufferSource();
    source.buffer = noiseBuffer;
    source.loop = true;
    const filter = audioContext.createBiquadFilter();
    filter.type = type === "ocean" ? "lowpass" : "highpass";
    filter.frequency.value = type === "ocean" ? 420 : 1800;
    source.connect(filter).connect(gain);
    source.start();
    ambientNodes = [source, gain, filter];
    ambientPlaying = true;
  }
  $("#soundToggle").addEventListener("click", () => {
    $("#soundControls").classList.toggle("active");
    const select = $("#soundSelect");
    if (ambientPlaying) { stopAmbient(); $("#soundToggle").textContent = "♪"; }
    else { startAmbient(select.value); $("#soundToggle").textContent = "Ⅱ"; }
  });
  $("#soundSelect").addEventListener("change", (event) => { if (ambientPlaying) startAmbient(event.target.value); });
  $("#volumeControl").addEventListener("input", (event) => {
    if (ambientGain) ambientGain.gain.value = Number(event.target.value);
  });

  renderMemories();
})();
