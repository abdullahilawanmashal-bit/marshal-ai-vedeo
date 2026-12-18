
const $ = id => document.getElementById(id);

let selectedPhoto = "";
let photoUrl = "";
let installPrompt = null;

const DB_NAME = "MarshalAIVideoDB";
const STORE = "projects";

// MARSHAL AI VIDEO BACKEND
const API_URL = "https://marshal-ai-vedeo.onrender.com";

function openDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, {
          keyPath: "id",
          autoIncrement: true
        });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function saveProject(project) {
  const db = await openDB();

  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).add(project);
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
  });
}

async function getProjects() {
  const db = await openDB();

  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readonly");
    const request = tx.objectStore(STORE).getAll();
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function deleteProject(id) {
  const db = await openDB();

  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).delete(id);
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
  });
}

function validDuration(id, statusId) {
  const value = Number($(id).value);

  if (!Number.isInteger(value) || value < 1 || value > 3600) {
    $(statusId).textContent =
      "Enter a duration between 1 and 3600 seconds.";
    return null;
  }

  return value;
}

function showPage(pageId) {
  document.querySelectorAll(".page").forEach(page => {
    page.classList.add("hidden");
  });

  $(pageId).classList.remove("hidden");

  document.querySelectorAll(".tab").forEach(tab => {
    tab.classList.toggle(
      "active",
      tab.dataset.page === pageId
    );
  });

  if (pageId === "galleryPage") renderGallery();
}

document.querySelectorAll(".tab").forEach(tab => {
  tab.addEventListener("click", () => {
    showPage(tab.dataset.page);
  });
});

// PHOTO UPLOAD
$("photoInput").addEventListener("change", event => {
  const file = event.target.files[0];
  if (!file) return;

  if (photoUrl) URL.revokeObjectURL(photoUrl);

  photoUrl = URL.createObjectURL(file);
  selectedPhoto = photoUrl;

  $("photoPreview").innerHTML = "";

  const img = document.createElement("img");
  img.src = photoUrl;
  img.alt = "Selected photo";

  $("photoPreview").appendChild(img);
  $("photoStatus").textContent = "Photo selected successfully.";
});

// TEXT TO VIDEO - RENDER + AGNES AI
$("textCreate").addEventListener("click", async () => {
  const prompt = $("videoPrompt").value.trim();

  if (!prompt) {
    $("textStatus").textContent =
      "Please describe your video first.";
    return;
  }

  const duration = validDuration(
    "videoDuration",
    "textStatus"
  );

  if (!duration) return;

  if (duration < 4 || duration > 12) {
    $("textStatus").textContent =
      "For this AI model, choose 4 to 12 seconds.";
    return;
  }

  const button = $("textCreate");
  button.disabled = true;
  button.textContent = "CONNECTING...";

  $("textStatus").textContent =
    "Connecting to MARSHAL AI VIDEO server...";

  try {
    const response = await fetch(API_URL + "/api/video", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        prompt: prompt,
        seconds: String(duration),
        aspect_ratio: "9:16"
      })
    });

    const result = await response.json();

    if (!response.ok) {
      $("textStatus").textContent =
        result.error || "Video request failed. Please try again.";
      console.error("API error:", result);
      return;
    }

    console.log("MARSHAL video response:", result);

    $("textStatus").textContent =
      "Video request submitted. Server response received. Check console for generation details.";

  } catch (error) {
    $("textStatus").textContent =
      "Connection failed. Please check your internet and try again.";
    console.error(error);
  } finally {
    button.disabled = false;
    button.textContent = "CREATE VIDEO";
  }
});

// TALKING PHOTO
$("photoCreate").addEventListener("click", async () => {
  if (!selectedPhoto) {
    $("photoStatus").textContent =
      "Please upload a photo first.";
    return;
  }

  const speech = $("speechText").value.trim();

  if (!speech) {
    $("photoStatus").textContent =
      "Please write what the person should say.";
    return;
  }

  const duration = validDuration(
    "photoDuration",
    "photoStatus"
  );

  if (!duration) return;

  try {
    const file = $("photoInput").files[0];

    await saveProject({
      type: "Talking Photo Draft",
      speech: speech,
      language: $("speechLanguage").value,
      duration: duration,
      photo: file,
      date: new Date().toLocaleString()
    });

    $("photoStatus").textContent =
      "Project saved successfully! AI animation connection is not yet enabled.";

    await renderGallery();

  } catch (error) {
    $("photoStatus").textContent =
      "Could not save project. Please try again.";
    console.error(error);
  }
});

// GALLERY
async function renderGallery() {
  const gallery = $("gallery");
  gallery.innerHTML = "<p>Loading projects...</p>";

  try {
    const projects = await getProjects();
    gallery.innerHTML = "";

    if (!projects.length) {
      gallery.textContent = "No saved projects yet.";
      return;
    }

    projects.forEach(project => {
      const card = document.createElement("div");
      card.className = "panel";

      const title = document.createElement("h3");
      title.textContent = project.type;

      const speech = document.createElement("p");
      speech.textContent = project.speech || "";

      const details = document.createElement("p");
      details.textContent =
        (project.language || "").toUpperCase() +
        " • " + project.duration + " seconds";

      const date = document.createElement("p");
      date.textContent = project.date;

      card.append(title);

      if (project.photo) {
        const image = document.createElement("img");
        image.src = URL.createObjectURL(project.photo);
        image.style.width = "100%";
        image.style.borderRadius = "10px";
        card.appendChild(image);
      }

      card.append(speech, details, date);

      const remove = document.createElement("button");
      remove.textContent = "DELETE PROJECT";

      remove.onclick = async () => {
        if (confirm("Delete this project?")) {
          await deleteProject(project.id);
          renderGallery();
        }
      };

      card.appendChild(remove);
      gallery.appendChild(card);
    });

  } catch (error) {
    gallery.textContent = "Unable to load saved projects.";
    console.error(error);
  }
}

// INSTALL APP
window.addEventListener("beforeinstallprompt", event => {
  event.preventDefault();
  installPrompt = event;
});

$("installBtn").addEventListener("click", async () => {
  if (!installPrompt) {
    alert("Use Chrome menu and choose Add to Home Screen.");
    return;
  }

  installPrompt.prompt();
  await installPrompt.userChoice;
  installPrompt = null;
});

// SERVICE WORKER
if ("serviceWorker" in navigator &&
    location.protocol.startsWith("http")) {
  navigator.serviceWorker.register("./service-worker.js")
    .catch(error => console.log("Service worker:", error));
}

renderGallery();
