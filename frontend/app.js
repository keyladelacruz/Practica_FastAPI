
// CONEXIÓN CON LA API DE RENDER

const API_URL = "https://practica-fastapi.onrender.com";

let token = sessionStorage.getItem("token");
let movies = [];
let editingId = null;

const $ = (id) => document.getElementById(id);

// PETICIONES A LA API

async function apiRequest(path, method = "GET", body = null) {
    const headers = {
        "Content-Type": "application/json"
    };

    if (token) {
        headers["Authorization"] = `Bearer ${token}`;
    }

    const options = {
        method,
        headers
    };

    if (body !== null) {
        options.body = JSON.stringify(body);
    }

    const response = await fetch(`${API_URL}${path}`, options);

    const data = await response.json().catch(() => null);

    if (!response.ok) {

        if (response.status === 401 && path !== "/login") {
            logout();
            throw new Error("Tu sesión ha expirado.");
        }

        throw new Error(
            typeof data?.detail === "string"
                ? data.detail
                : `Error de la API: ${response.status}`
        );
    }

    return data;
}

// INICIO DE SESIÓN

$("login-form").addEventListener("submit", async (e) => {
    e.preventDefault();

    const email = $("email").value.trim();
    const password = $("password").value;
    const button = e.target.querySelector("button");

    button.disabled = true;
    button.textContent = "Conectando...";

    $("login-message").textContent = "";

    try {
        const data = await apiRequest("/login", "POST", {
            email,
            password
        });

        token = data.access_token;

        sessionStorage.setItem("token", token);

        $("login-form").reset();

        showDashboard();

    } catch (error) {
        $("login-message").textContent = error.message;
        $("login-message").className = "error";

    } finally {
        button.disabled = false;
        button.textContent = "Iniciar sesión";
    }
});

// MOSTRAR PANEL PRINCIPAL

function showDashboard() {
    $("login-section").classList.add("hidden");
    $("dashboard").classList.remove("hidden");

    loadMovies();
}

// CERRAR SESIÓN

function logout() {
    sessionStorage.removeItem("token");

    token = null;
    movies = [];

    closeModal();

    $("dashboard").classList.add("hidden");
    $("login-section").classList.remove("hidden");

    $("movies-container").replaceChildren();
    $("login-message").textContent = "";
}

$("logout-btn").addEventListener("click", logout);

// MENSAJES DEL SISTEMA

function showMessage(message, type = "success") {
    $("message").textContent = message;
    $("message").className = type;
}

// CONSULTAR PELÍCULAS - GET

async function loadMovies() {
    $("api-status").textContent = "Conectando...";

    try {
        movies = await apiRequest("/movies");

        $("api-status").textContent = "En línea";
        $("api-status").style.color = "#4ade80";

        updateStats();
        filterMovies();

    } catch (error) {
        $("api-status").textContent = "Error";
        $("api-status").style.color = "#f87171";

        showMessage(error.message, "error");
    }
}

// ACTUALIZAR ESTADÍSTICAS

function updateStats() {
    $("total-movies").textContent = movies.length;

    const average = movies.length
        ? movies.reduce(
            (sum, movie) => sum + Number(movie.rating), 0
        ) / movies.length
        : 0;

    $("average-rating").textContent = average.toFixed(1);
}

// CREAR ELEMENTOS DE FORMA SEGURA

function createElement(tag, className, text) {
    const element = document.createElement(tag);

    if (className) {
        element.className = className;
    }

    if (text !== undefined) {
        element.textContent = text;
    }

    return element;
}

// MOSTRAR CATÁLOGO

function renderMovies(list) {
    const container = $("movies-container");

    container.replaceChildren();

    if (list.length === 0) {
        container.appendChild(
            createElement(
                "div",
                "empty-state",
                "🎬 No se encontraron películas."
            )
        );

        return;
    }

    list.forEach(movie => {

        const card = createElement("article", "movie-card");

        const poster = createElement(
            "div", "movie-poster", "🎬"
        );

        const title = createElement(
            "h3", "", movie.title
        );

        const info = createElement(
            "p",
            "movie-info",
            `ID: ${movie.id} | Año: ${movie.year}`
        );

        const description = createElement(
            "p", "movie-description", movie.overview
        );

        const rating = createElement(
            "p", "rating", `⭐ ${movie.rating} / 10`
        );

        const category = createElement(
            "span", "category", movie.category
        );

        const actions = createElement(
            "div", "movie-actions"
        );

        const editButton = createElement(
            "button", "btn-edit", "✏️ Editar"
        );

        editButton.addEventListener("click", () => {
            openModal(movie);
        });

        const deleteButton = createElement(
            "button", "btn-delete", "🗑️ Eliminar"
        );

        deleteButton.addEventListener("click", () => {
            deleteMovie(movie.id);
        });

        actions.append(editButton, deleteButton);

        card.append(
            poster,
            title,
            info,
            description,
            rating,
            category,
            actions
        );

        container.appendChild(card);
    });
}

// BUSCADOR DE PELÍCULAS

function filterMovies() {
    const search = $("search").value.toLowerCase().trim();

    const filtered = movies.filter(movie =>
        movie.title.toLowerCase().includes(search) ||
        movie.category.toLowerCase().includes(search) ||
        String(movie.year).includes(search)
    );

    renderMovies(filtered);
}

$("search").addEventListener("input", filterMovies);

// ABRIR VENTANA MODAL

function openModal(movie = null) {
    $("movie-form").reset();

    if (movie) {

        editingId = movie.id;

        $("modal-title").textContent = "Editar película";

        $("movie-id").value = movie.id;
        $("movie-id").readOnly = true;

        $("movie-title").value = movie.title;
        $("movie-overview").value = movie.overview;
        $("movie-year").value = movie.year;
        $("movie-rating").value = movie.rating;
        $("movie-category").value = movie.category;

    } else {

        editingId = null;

        $("modal-title").textContent = "Agregar película";
        $("movie-id").readOnly = false;

        const nextId = movies.length
            ? Math.max(...movies.map(movie => movie.id)) + 1
            : 1;

        $("movie-id").value = nextId;
    }

    $("movie-modal").classList.remove("hidden");
}

// CERRAR VENTANA MODAL

function closeModal() {
    $("movie-modal").classList.add("hidden");
    $("movie-form").reset();

    editingId = null;
}

$("add-movie-btn").addEventListener("click", () => {
    openModal();
});

$("close-modal").addEventListener("click", closeModal);

$("cancel-btn").addEventListener("click", closeModal);

$("movie-modal").addEventListener("click", (e) => {
    if (e.target === $("movie-modal")) {
        closeModal();
    }
});

document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
        closeModal();
    }
});

// AGREGAR Y ACTUALIZAR PELÍCULAS - POST Y PUT

$("movie-form").addEventListener("submit", async (e) => {
    e.preventDefault();

    const movie = {
        id: Number($("movie-id").value),
        title: $("movie-title").value.trim(),
        overview: $("movie-overview").value.trim(),
        year: Number($("movie-year").value),
        rating: Number($("movie-rating").value),
        category: $("movie-category").value.trim()
    };

    const button = e.target.querySelector(
        'button[type="submit"]'
    );

    button.disabled = true;
    button.textContent = "Guardando...";

    try {

        if (editingId !== null) {

            await apiRequest(
                `/movies/${editingId}`,
                "PUT",
                movie
            );

            showMessage("Película actualizada correctamente.");

        } else {

            await apiRequest(
                "/movies",
                "POST",
                movie
            );

            showMessage("Película agregada correctamente.");
        }

        closeModal();
        await loadMovies();

    } catch (error) {

        alert(error.message);

    } finally {

        button.disabled = false;
        button.textContent = "Guardar película";
    }
});

// ELIMINAR PELÍCULAS - DELETE

async function deleteMovie(id) {

    const confirmed = confirm(
        "¿Estás seguro de eliminar esta película?"
    );

    if (!confirmed) {
        return;
    }

    try {

        await apiRequest(`/movies/${id}`, "DELETE");

        showMessage("Película eliminada correctamente.");

        await loadMovies();

    } catch (error) {

        showMessage(error.message, "error");
    }
}

// COMPROBAR SI EXISTE UNA SESIÓN ACTIVA

if (token) {
    showDashboard();
}
