
// ==========================================
// REVENTO - JAVASCRIPT COMPLET
// Supabase + Administration + Panier + Commandes
// + Disponibilités + PayPal Sandbox
// ==========================================

// CONFIGURATION SUPABASE
const SUPABASE_URL = "https://azmjtwukeokczrxtdxfs.supabase.co";
const SUPABASE_KEY = "sb_publishable_PMIkPh7-0EOuVS14gJAU-A_MX_xqmM9";
const ADMIN_UID = "a173203d-586f-453e-9ed4-0323f2d1a435";
const SELLER_EMAIL = "TON-EMAIL@example.com";

// URL DU SITE
const SITE_URL = "https://freedom427.github.io/revento/";

const supabaseClient = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_KEY
);

// ==========================================
// VARIABLES
// ==========================================

let items = [];
let selected = "Tous";
let editing = null;
let selectedPhoto = null;
let isAdmin = false;
let cart = [];

try {
  cart = JSON.parse(localStorage.getItem("revento_cart")) || [];
  if (!Array.isArray(cart)) cart = [];
} catch (e) {
  cart = [];
}

// ==========================================
// ARTICLE DE DEMONSTRATION
// ==========================================

const demoProduct = {
  id: "demo",
  name: "Sweat noir",
  price: 25,
  cat: "Vêtements",
  size: "M",
  condition: "Très bon état",
  description: "Sweat noir de démonstration pour tester REVENTO.",
  image: "https://images.unsplash.com/photo-1556821840-3a63f95609a7?w=600",
  sold: false,
  availability: "available",
  demo: true
};

// ==========================================
// OUTILS
// ==========================================

function safe(s) {
  return String(s ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[c]));
}

function mapProduct(p) {
  return {
    id: p.id,
    name: p.name,
    price: Number(p.price),
    cat: p.category,
    size: p.size || "",
    condition: p.condition || "",
    description: p.description || "",
    image: p.image_url || "",
    sold: Boolean(p.sold),
    availability: "unknown",
    demo: false
  };
}

function saveCart() {
  localStorage.setItem("revento_cart", JSON.stringify(cart));
}

function availabilityLabel(status) {
  const labels = {
    available: "Disponible",
    reserved: "Réservé",
    sold: "Vendu",
    unknown: "Statut indisponible"
  };

  return labels[status] || "Statut inconnu";
}

// ==========================================
// CHARGEMENT DES ANNONCES ET DES STATUTS
// ==========================================

async function loadProducts() {
  const [productsResult, availabilityResult] = await Promise.all([
    supabaseClient
      .from("products")
      .select("*")
      .order("created_at", { ascending: false }),

    supabaseClient.rpc("get_product_availability")
  ]);

  const { data, error } = productsResult;

  if (error) {
    console.error(error);
    alert("Impossible de charger les annonces.");
    return;
  }

  if (availabilityResult.error) {
    console.error(
      "Erreur de chargement des disponibilités :",
      availabilityResult.error
    );
  }

  const availabilityMap = new Map();

  if (!availabilityResult.error && availabilityResult.data) {
    availabilityResult.data.forEach(row => {
      availabilityMap.set(
        String(row.product_id),
        row.availability
      );
    });
  }

  if (!data || data.length === 0) {
    items = [{ ...demoProduct }];
  } else {
    items = data.map(p => {
      const product = mapProduct(p);

      if (product.sold) {
        product.availability = "sold";
      } else if (availabilityResult.error) {
        product.availability = "unknown";
      } else {
        product.availability =
          availabilityMap.get(String(product.id)) || "available";
      }

      return product;
    });
  }

  cart = cart.filter(c =>
    items.some(p =>
      String(p.id) === String(c.id) &&
      p.availability === "available"
    )
  );

  saveCart();
  render();
  updateCart();

  if (isAdmin) manage();
}

// ==========================================
// AFFICHAGE DES ANNONCES
// ==========================================

function render() {
  const search = document.getElementById("search");
  const sortElement = document.getElementById("sort");

  if (!search || !sortElement) return;

  const q = search.value.toLowerCase();

  let list = items.filter(p =>
    (selected === "Tous" || p.cat === selected) &&
    (p.name + " " + p.description + " " + p.cat)
      .toLowerCase()
      .includes(q)
  );

  const sort = sortElement.value;

  if (sort === "low") list.sort((a, b) => a.price - b.price);
  if (sort === "high") list.sort((a, b) => b.price - a.price);
  if (sort === "recent") list.sort((a, b) => Number(b.id) - Number(a.id));

  document.getElementById("count").textContent =
    list.length + " article(s) trouvé(s)";

  document.getElementById("products").innerHTML =
    list.length ? list.map(p => {
      const inCart = cart.some(c =>
        String(c.id) === String(p.id)
      );

      let statusHTML = "";

      if (p.availability === "sold") {
        statusHTML = '<p class="sold">VENDU</p>';
      } else if (p.availability === "reserved") {
        statusHTML = `
          <p style="
            display:inline-block;
            padding:7px 12px;
            border-radius:20px;
            background:#fff0d6;
            color:#a66a00;
            font-size:12px;
            font-weight:bold;
          ">RÉSERVÉ</p>
        `;
      } else if (p.availability === "unknown") {
        statusHTML = `
          <p style="
            display:inline-block;
            padding:7px 12px;
            border-radius:20px;
            background:#eee;
            color:#555;
            font-size:12px;
            font-weight:bold;
          ">STATUT INDISPONIBLE</p>
        `;
      } else {
        statusHTML = `
          <p style="
            display:inline-block;
            padding:7px 12px;
            border-radius:20px;
            background:#e4f6e9;
            color:#237a3b;
            font-size:12px;
            font-weight:bold;
          ">DISPONIBLE</p>

          <button
            class="contact"
            onclick="addToCart('${safe(p.id)}')"
            ${inCart ? "disabled" : ""}
          >
            ${inCart ? "✓ Déjà dans le panier" : "🛒 Ajouter au panier"}
          </button>

          <a
            class="contact"
            href="mailto:${encodeURIComponent(SELLER_EMAIL)}?subject=${encodeURIComponent("REVENTO - " + p.name)}&body=${encodeURIComponent("Bonjour, je suis intéressé(e) par votre annonce : " + p.name + ". Est-il toujours disponible ?")}"
          >
            ✉ Contacter le vendeur
          </a>
        `;
      }

      return `
        <article class="product">
          <img
            src="${safe(p.image || "https://placehold.co/600x400?text=REVENTO")}"
            alt="${safe(p.name)}"
          >

          <div class="info">
            <span class="tag">${safe(p.cat)}</span>
            <h3>${safe(p.name)}</h3>

            <p class="state">
              Taille : ${safe(p.size || "Non précisée")}
            </p>

            <p class="state">${safe(p.condition)}</p>

            <p class="price">
              ${p.price.toFixed(2).replace(".", ",")} €
            </p>

            ${statusHTML}

            ${p.demo ? '<p class="state">Article de démonstration</p>' : ""}
          </div>
        </article>
      `;
    }).join("")
    : '<div class="empty">Aucun article trouvé pour le moment.</div>';
}

// ==========================================
// CATEGORIES
// ==========================================

function category(cat, button) {
  selected = cat;

  document.querySelectorAll(".cat").forEach(b =>
    b.classList.remove("active")
  );

  button.classList.add("active");
  render();
}

// ==========================================
// PANIER
// ==========================================

function addToCart(id) {
  const product = items.find(p =>
    String(p.id) === String(id)
  );

  if (!product || product.availability !== "available") {
    alert("Cet article n'est plus disponible.");
    return;
  }

  const alreadyAdded = cart.some(c =>
    String(c.id) === String(id)
  );

  if (alreadyAdded) {
    alert("Cet article est déjà dans ton panier.");
    return;
  }

  cart.push({
    id: String(id),
    quantity: 1
  });

  saveCart();
  updateCart();
  render();

  alert(product.name + " a été ajouté au panier !");
}

function removeFromCart(id) {
  cart = cart.filter(c =>
    String(c.id) !== String(id)
  );

  saveCart();
  updateCart();
  render();
  renderCart();
}

// ==========================================
// BOUTON DU PANIER
// ==========================================

function updateCart() {
  const count = cart.reduce(
    (total, p) => total + p.quantity,
    0
  );

  let button = document.getElementById("cartButton");

  if (!button) {
    button = document.createElement("button");
    button.id = "cartButton";

    button.style.cssText = `
      position: fixed;
      right: 20px;
      bottom: 20px;
      z-index: 9999;
      padding: 14px 22px;
      border: none;
      border-radius: 30px;
      background: #222;
      color: white;
      font-size: 16px;
      font-weight: bold;
      cursor: pointer;
      box-shadow: 0 4px 15px rgba(0,0,0,0.2);
      transition: transform .2s, background .2s;
    `;

    button.onmouseenter = () => {
      button.style.transform = "translateY(-3px)";
      button.style.background = "#444";
    };

    button.onmouseleave = () => {
      button.style.transform = "translateY(0)";
      button.style.background = "#222";
    };

    button.onclick = showCart;
    document.body.appendChild(button);
  }

  button.textContent = "🛒 Mon panier (" + count + ")";
  createCartPanel();
}

// ==========================================
// CREATION DU PANIER LATERAL
// ==========================================

function createCartPanel() {
  if (document.getElementById("cartPanel")) return;

  const backdrop = document.createElement("div");
  backdrop.id = "cartBackdrop";

  backdrop.style.cssText = `
    display: none;
    position: fixed;
    inset: 0;
    z-index: 9997;
    background: rgba(0,0,0,0.48);
    backdrop-filter: blur(2px);
  `;

  backdrop.onclick = closeCart;
  document.body.appendChild(backdrop);

  const panel = document.createElement("div");
  panel.id = "cartPanel";

  panel.style.cssText = `
    display: none;
    position: fixed;
    top: 0;
    right: 0;
    z-index: 9998;
    width: min(440px, 100%);
    height: 100vh;
    overflow-y: auto;
    box-sizing: border-box;
    background: #fff;
    color: #222;
    padding: 28px;
    box-shadow: -8px 0 35px rgba(0,0,0,0.18);
    font-family: Arial, sans-serif;
  `;

  document.body.appendChild(panel);
}

// ==========================================
// OUVRIR ET FERMER LE PANIER
// ==========================================

function showCart() {
  const panel = document.getElementById("cartPanel");
  const backdrop = document.getElementById("cartBackdrop");

  if (panel.style.display === "block") {
    closeCart();
    return;
  }

  renderCart();
  backdrop.style.display = "block";
  panel.style.display = "block";
  document.body.style.overflow = "hidden";
}

function closeCart() {
  const panel = document.getElementById("cartPanel");
  const backdrop = document.getElementById("cartBackdrop");

  if (panel) panel.style.display = "none";
  if (backdrop) backdrop.style.display = "none";

  document.body.style.overflow = "";
}

// ==========================================
// AFFICHAGE DU CONTENU DU PANIER
// ==========================================

function renderCart() {
  const panel = document.getElementById("cartPanel");
  if (!panel) return;

  let total = 0;

  const cartProducts = cart.map(c => {
    const product = items.find(p =>
      String(p.id) === String(c.id)
    );

    if (!product || product.availability !== "available") {
      return null;
    }

    return { ...product, quantity: c.quantity };
  }).filter(Boolean);

  let content = `
    <div style="
      display:flex;
      justify-content:space-between;
      align-items:center;
      padding-bottom:20px;
      border-bottom:1px solid #eee;
    ">
      <div>
        <p style="
          margin:0 0 5px;
          color:#888;
          font-size:12px;
          letter-spacing:2px;
          text-transform:uppercase;
        ">REVENTO</p>

        <h2 style="margin:0;font-size:25px;">Mon panier</h2>
      </div>

      <button
        onclick="closeCart()"
        aria-label="Fermer le panier"
        style="
          width:38px;
          height:38px;
          border:0;
          border-radius:50%;
          background:#f2f2f2;
          font-size:24px;
          cursor:pointer;
        "
      >×</button>
    </div>

    <p style="margin:18px 0;color:#777;font-size:14px;">
      ${cartProducts.length} article(s) dans ton panier
    </p>
  `;

  if (cartProducts.length === 0) {
    content += `
      <div style="text-align:center;padding:65px 15px;">
        <div style="font-size:48px;margin-bottom:15px;">🛒</div>
        <h3>Ton panier est vide</h3>

        <p style="color:#888;font-size:14px;line-height:1.6;">
          Découvre les annonces REVENTO et ajoute tes articles préférés.
        </p>

        <button
          onclick="closeCart()"
          style="
            margin-top:15px;
            padding:13px 22px;
            border:0;
            border-radius:8px;
            background:#222;
            color:white;
            font-weight:bold;
            cursor:pointer;
          "
        >
          Découvrir les articles
        </button>
      </div>
    `;
  } else {
    content += `<div style="margin-top:15px;">`;

    cartProducts.forEach(p => {
      const subtotal = p.price * p.quantity;
      total += subtotal;

      content += `
        <div style="
          display:flex;
          gap:15px;
          padding:16px 0;
          border-bottom:1px solid #eee;
          align-items:center;
        ">
          <img
            src="${safe(p.image || "https://placehold.co/200x200?text=REVENTO")}"
            alt="${safe(p.name)}"
            style="
              width:95px;
              height:110px;
              object-fit:cover;
              border-radius:10px;
              background:#f3f3f3;
            "
          >

          <div style="flex:1;min-width:0;">
            <strong style="display:block;font-size:16px;margin-bottom:7px;">
              ${safe(p.name)}
            </strong>

            <p style="margin:0 0 5px;color:#888;font-size:13px;">
              ${safe(p.cat)} · Taille ${safe(p.size || "Non précisée")}
            </p>

            <strong style="font-size:16px;">
              ${p.price.toFixed(2).replace(".", ",")} €
            </strong>

            <div style="margin-top:10px;">
              <button
                onclick="removeFromCart('${safe(p.id)}')"
                style="
                  border:0;
                  background:none;
                  color:#888;
                  padding:0;
                  text-decoration:underline;
                  font-size:13px;
                  cursor:pointer;
                "
              >
                Retirer
              </button>
            </div>
          </div>
        </div>
      `;
    });

    content += `</div>`;

    content += `
      <div style="
        margin-top:25px;
        padding-top:20px;
        border-top:1px solid #ddd;
      ">
        <div style="
          display:flex;
          justify-content:space-between;
          align-items:center;
          font-size:18px;
          font-weight:bold;
        ">
          <span>Total</span>
          <span>${total.toFixed(2).replace(".", ",")} €</span>
        </div>

        <p style="
          color:#888;
          font-size:12px;
          line-height:1.5;
          margin-top:15px;
        ">
          Le paiement sera effectué sur PayPal Sandbox pour les tests.
        </p>

        <button
          onclick="openCheckout()"
          style="
            width:100%;
            margin-top:16px;
            padding:15px;
            border:0;
            border-radius:8px;
            background:#222;
            color:white;
            font-size:15px;
            font-weight:bold;
            cursor:pointer;
          "
        >
          Passer commande
        </button>

        <button
          onclick="closeCart()"
          style="
            width:100%;
            margin-top:10px;
            padding:13px;
            border:1px solid #ddd;
            border-radius:8px;
            background:white;
            color:#222;
            font-size:14px;
            cursor:pointer;
          "
        >
          Continuer mes achats
        </button>
      </div>
    `;
  }

  panel.innerHTML = content;
}

// ==========================================
// PAGE DE COMMANDE
// ==========================================

function getCartProducts() {
  return cart.map(c => {
    const product = items.find(p =>
      String(p.id) === String(c.id)
    );

    if (!product || product.availability !== "available") {
      return null;
    }

    return {
      ...product,
      quantity: c.quantity || 1
    };
  }).filter(Boolean);
}

function openCheckout() {
  const cartProducts = getCartProducts();

  if (cartProducts.length === 0) {
    alert("Ton panier est vide.");
    return;
  }

  closeCart();
  renderCheckout();

  document.getElementById("boutique").style.display = "none";
  document.querySelector(".hero").style.display = "none";
  document.getElementById("checkout").style.display = "block";

  document.getElementById("checkout").scrollIntoView({
    behavior: "smooth",
    block: "start"
  });
}

function closeCheckout() {
  document.getElementById("checkout").style.display = "none";
  document.getElementById("boutique").style.display = "block";
  document.querySelector(".hero").style.display = "block";

  document.getElementById("boutique").scrollIntoView({
    behavior: "smooth",
    block: "start"
  });
}

function renderCheckout() {
  const container = document.getElementById("checkoutItems");
  const totalElement = document.getElementById("checkoutTotal");
  const cartProducts = getCartProducts();

  if (!container || !totalElement) return;

  if (cartProducts.length === 0) {
    container.innerHTML = "<p class='sub'>Ton panier est vide.</p>";
    totalElement.textContent = "0,00 €";
    return;
  }

  let total = 0;

  container.innerHTML = cartProducts.map(p => {
    const subtotal = p.price * p.quantity;
    total += subtotal;

    return `
      <div style="
        display:flex;
        align-items:center;
        gap:15px;
        padding:14px 0;
        border-bottom:1px solid #eee;
      ">
        <img
          src="${safe(p.image || "https://placehold.co/160x160?text=REVENTO")}"
          alt="${safe(p.name)}"
          style="
            width:75px;
            height:85px;
            object-fit:cover;
            border-radius:8px;
          "
        >

        <div style="flex:1;">
          <strong>${safe(p.name)}</strong>

          <p class="sub" style="margin:5px 0;">
            ${safe(p.cat)} · Taille ${safe(p.size || "Non précisée")}
          </p>

          <span>${p.price.toFixed(2).replace(".", ",")} €</span>
        </div>

        <strong>
          ${subtotal.toFixed(2).replace(".", ",")} €
        </strong>
      </div>
    `;
  }).join("");

  totalElement.textContent =
    total.toFixed(2).replace(".", ",") + " €";
}

// ==========================================
// PAYPAL - CONFIRMATION DU PAIEMENT
// ==========================================

async function capturePayPalPayment() {
  const params = new URLSearchParams(window.location.search);
  const paypalOrderId = params.get("token");

  if (!paypalOrderId) return;

  const storageKey = "revento_capture_" + paypalOrderId;

  if (sessionStorage.getItem(storageKey) === "success") {
    return;
  }

  if (sessionStorage.getItem(storageKey) === "processing") {
    return;
  }

  sessionStorage.setItem(storageKey, "processing");

  try {
    const { data, error } = await supabaseClient.functions.invoke(
      "paypal-capture-order",
      {
        body: { paypalOrderId }
      }
    );

    if (error || !data?.success) {
      console.error("Erreur confirmation PayPal :", error, data);

      sessionStorage.removeItem(storageKey);

      alert(
        "Le paiement n'a pas pu être confirmé automatiquement. " +
        "Ne repaie pas. Contacte le vendeur pour vérifier la commande."
      );

      return;
    }

    sessionStorage.setItem(storageKey, "success");

    cart = [];
    saveCart();
    updateCart();

    await loadProducts();

    alert(
      "Paiement confirmé avec succès !\n\n" +
      "Commande REVENTO n°" + data.orderId +
      "\nMerci pour ton achat !"
    );

    window.history.replaceState({}, document.title, SITE_URL);

  } catch (error) {
    console.error("Erreur capture PayPal :", error);

    sessionStorage.removeItem(storageKey);

    alert(
      "Impossible de vérifier le paiement. " +
      "Ne repaie pas et contacte le vendeur."
    );
  }
}

// ==========================================
// ENREGISTREMENT ET PAIEMENT DES COMMANDES
// ==========================================

document.getElementById("checkoutForm").addEventListener("submit", async e => {
  e.preventDefault();

  const form = e.currentTarget;
  const submitButton = form.querySelector('button[type="submit"]');
  const email = document.getElementById("customerEmail").value.trim();
  const cartProducts = getCartProducts();

  if (!email || cartProducts.length === 0) {
    alert("Vérifie ton adresse e-mail et ton panier.");
    return;
  }

  if (cartProducts.some(p => p.demo || !/^\d+$/.test(String(p.id)))) {
    alert(
      "Le sweat de démonstration ne peut pas être commandé. " +
      "Publie une vraie annonce depuis l'administration, puis ajoute-la au panier."
    );
    return;
  }

  const orderItems = cartProducts.map(p => ({
    id: Number(p.id),
    quantity: Number(p.quantity || 1)
  }));

  if (submitButton) {
    submitButton.disabled = true;
    submitButton.textContent = "Préparation du paiement...";
  }

  try {
    const { data, error } = await supabaseClient.functions.invoke(
      "paypal-create-order",
      {
        body: {
          email,
          items: orderItems,
          returnUrl: SITE_URL,
          cancelUrl: SITE_URL
        }
      }
    );

    if (error) {
      console.error("Erreur création PayPal :", error, data);
      throw new Error(
        data?.error || "Impossible de préparer le paiement."
      );
    }

    if (!data?.approvalUrl) {
      throw new Error(
        data?.error || "Lien de paiement PayPal introuvable."
      );
    }

    // Le panier reste enregistré jusqu'à confirmation du paiement.
    window.location.href = data.approvalUrl;

  } catch (error) {
    console.error(error);

    alert(
      error.message ||
      "Une erreur est survenue pendant la préparation du paiement."
    );

    if (submitButton) {
      submitButton.disabled = false;
      submitButton.textContent = "Confirmer ma commande";
    }
  }
});

// ==========================================
// CONNEXION ADMINISTRATEUR
// ==========================================

function login() {
  document.getElementById("loginModal").classList.add("open");
}

function closeLogin() {
  document.getElementById("loginModal").classList.remove("open");
}

async function checkLogin() {
  const email = prompt("Adresse e-mail administrateur :");

  if (!email) return;

  const password = document.getElementById("password").value;

  if (!password) {
    alert("Entre ton mot de passe.");
    return;
  }

  const { data, error } = await supabaseClient.auth.signInWithPassword({
    email,
    password
  });

  if (error || !data.user || data.user.id !== ADMIN_UID) {
    await supabaseClient.auth.signOut();
    alert("Identifiants incorrects ou accès non autorisé.");
    return;
  }

  isAdmin = true;
  closeLogin();

  document.getElementById("admin").classList.add("open");

  await loadProducts();
  manage();
  await loadOrders();

  document.getElementById("admin").scrollIntoView({
    behavior: "smooth"
  });
}

async function logout() {
  await supabaseClient.auth.signOut();

  isAdmin = false;

  document.getElementById("admin").classList.remove("open");
  document.getElementById("password").value = "";

  resetForm();
}

// ==========================================
// FORMULAIRE ADMINISTRATEUR
// ==========================================

function resetForm() {
  editing = null;
  selectedPhoto = null;

  document.getElementById("productForm").reset();

  document.getElementById("formTitle").textContent =
    "Ajouter un article";

  document.getElementById("saveBtn").textContent =
    "Ajouter l'annonce";
}

// ==========================================
// GESTION DES PHOTOS
// ==========================================

document.getElementById("photo").addEventListener("change", e => {
  const file = e.target.files[0];

  if (!file) {
    selectedPhoto = null;
    return;
  }

  if (file.size > 5 * 1024 * 1024) {
    alert("La photo doit faire moins de 5 Mo.");
    e.target.value = "";
    selectedPhoto = null;
    return;
  }

  selectedPhoto = file;
});

async function uploadPhoto(file) {
  if (!file) return null;

  const extension = file.name.split(".").pop().toLowerCase();

  const fileName =
    Date.now() + "-" +
    Math.random().toString(36).slice(2) +
    "." + extension;

  const path = fileName;

  const { error } = await supabaseClient.storage
    .from("revento-photos")
    .upload(path, file, {
      upsert: true
    });

  if (error) {
    console.error(error);
    throw new Error("Impossible d'envoyer la photo.");
  }

  const { data } = supabaseClient.storage
    .from("revento-photos")
    .getPublicUrl(path);

  return data.publicUrl;
}

// ==========================================
// AJOUT ET MODIFICATION D'ANNONCES
// ==========================================

document.getElementById("productForm").addEventListener("submit", async e => {
  e.preventDefault();

  if (!isAdmin) {
    alert("Tu dois être connecté pour gérer les annonces.");
    return;
  }

  const existing = items.find(p =>
    String(p.id) === String(editing)
  );

  let image = existing?.image || "";

  try {
    if (selectedPhoto) {
      image = await uploadPhoto(selectedPhoto);
    }
  } catch (error) {
    alert(error.message);
    return;
  }

  const product = {
    name: document.getElementById("name").value.trim(),
    price: Number(document.getElementById("price").value),
    category: document.getElementById("cat").value,
    size: document.getElementById("size").value.trim(),
    condition: document.getElementById("condition").value,
    description: document.getElementById("description").value.trim(),
    image_url: image,
    sold: existing?.sold || false
  };

  if (
    !product.name ||
    !product.description ||
    !Number.isFinite(product.price) ||
    product.price <= 0
  ) {
    alert("Vérifie les informations de ton annonce.");
    return;
  }

  let result;

  if (editing !== null) {
    result = await supabaseClient
      .from("products")
      .update(product)
      .eq("id", editing);
  } else {
    result = await supabaseClient
      .from("products")
      .insert([product]);
  }

  if (result.error) {
    console.error(result.error);
    alert("Erreur lors de l'enregistrement de l'annonce.");
    return;
  }

  alert(
    editing !== null
      ? "Annonce modifiée !"
      : "Annonce ajoutée !"
  );

  resetForm();
  await loadProducts();
});

// ==========================================
// LISTE ADMINISTRATEUR DES ANNONCES
// ==========================================

function manage() {
  const adminItems = items.filter(p => !p.demo);

  document.getElementById("manageList").innerHTML =
    adminItems.map(p => `
      <div class="adminrow">
        <div>
          <strong>${safe(p.name)}</strong>
          <br>
          <span class="sub">
            ${p.price} € · ${safe(availabilityLabel(p.availability))}
          </span>
        </div>

        <div>
          <button class="edit" onclick="editItem(${Number(p.id)})">
            Modifier
          </button>

          <button class="status" onclick="toggleSold(${Number(p.id)})">
            ${p.sold ? "Remettre" : "Vendu"}
          </button>

          <button class="delete" onclick="deleteItem(${Number(p.id)})">
            Supprimer
          </button>
        </div>
      </div>
    `).join("") || "<p class='sub'>Aucune annonce.</p>";
}

// ==========================================
// GESTION DES COMMANDES
// ==========================================

function ensureOrdersPanel() {
  if (document.getElementById("ordersManagement")) return;

  const admin = document.getElementById("admin");

  if (!admin) return;

  const panel = document.createElement("section");
  panel.id = "ordersManagement";

  panel.style.cssText = `
    margin-top:35px;
    padding:25px;
    background:#fff;
    color:#222;
    border:1px solid #e8e8e8;
    border-radius:14px;
    font-family:Arial,sans-serif;
  `;

  panel.innerHTML = `
    <div style="
      display:flex;
      justify-content:space-between;
      align-items:center;
      flex-wrap:wrap;
      gap:15px;
      margin-bottom:20px;
    ">
      <div>
        <p style="
          margin:0 0 6px;
          color:#888;
          font-size:12px;
          letter-spacing:2px;
        ">REVENTO ADMIN</p>

        <h2 style="margin:0;font-size:23px;">
          Gestion des commandes
        </h2>
      </div>

      <button
        id="refreshOrdersButton"
        type="button"
        style="
          padding:11px 17px;
          border:0;
          border-radius:8px;
          background:#222;
          color:white;
          font-weight:bold;
          cursor:pointer;
        "
      >
        ↻ Actualiser
      </button>
    </div>

    <div id="ordersList">
      <p style="color:#888;">Chargement des commandes...</p>
    </div>
  `;

  admin.appendChild(panel);

  document.getElementById("refreshOrdersButton")
    .addEventListener("click", loadOrders);

  document.getElementById("ordersList")
    .addEventListener("change", event => {
      const select = event.target.closest("[data-order-id]");

      if (!select) return;

      const orderId = Number(select.dataset.orderId);
      const status = select.value;

      if (!Number.isInteger(orderId) || orderId <= 0) return;

      updateOrderStatus(orderId, status);
    });
}

function orderStatusLabel(status) {
  const labels = {
    pending: "En attente de paiement",
    processed: "Paiement confirmé",
    cancelled: "Annulée"
  };

  return labels[status] || status;
}

async function loadOrders() {
  if (!isAdmin) return;

  ensureOrdersPanel();

  const container = document.getElementById("ordersList");

  if (!container) return;

  container.innerHTML =
    "<p style='color:#888;'>Chargement des commandes...</p>";

  const { data, error } = await supabaseClient
    .from("orders")
    .select("id, created_at, customer_email, total, status, items")
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Erreur chargement commandes :", error);

    container.innerHTML = `
      <p style="color:#b00020;">
        Impossible de charger les commandes.
      </p>
      <p style="color:#777;font-size:13px;">
        ${safe(error.message)}
      </p>
    `;

    return;
  }

  if (!data || data.length === 0) {
    container.innerHTML = `
      <div style="
        padding:30px 15px;
        text-align:center;
        background:#f8f8f8;
        border-radius:10px;
      ">
        <div style="font-size:35px;">📦</div>
        <h3 style="margin-bottom:5px;">Aucune commande</h3>
        <p style="color:#888;margin:0;">
          Les nouvelles commandes apparaîtront ici.
        </p>
      </div>
    `;

    return;
  }

  container.innerHTML = data.map(order => {
    const orderItems = Array.isArray(order.items)
      ? order.items
      : [];

    const date = order.created_at
      ? new Date(order.created_at).toLocaleString("fr-FR")
      : "Date inconnue";

    const total = Number(order.total || 0)
      .toFixed(2)
      .replace(".", ",");

    const productsHTML = orderItems.length
      ? orderItems.map(product => {
          const name = product.name || product.title || "Article";
          const quantity = Number(product.quantity || 1);
          const price = Number(product.price || 0);

          return `
            <div style="
              display:flex;
              justify-content:space-between;
              gap:10px;
              padding:8px 0;
              border-bottom:1px solid #eee;
              font-size:14px;
            ">
              <span>
                ${safe(name)} × ${quantity}
              </span>

              <strong>
                ${(price * quantity).toFixed(2).replace(".", ",")} €
              </strong>
            </div>
          `;
        }).join("")
      : "<p style='color:#888;font-size:13px;'>Détail des articles indisponible.</p>";

    const currentStatus = [
      "pending",
      "processed",
      "cancelled"
    ].includes(order.status) ? order.status : "pending";

    // Seules les commandes en attente peuvent être annulées ici.
    // Le statut processed est réservé à la confirmation PayPal.
    const actionHTML = currentStatus === "pending"
      ? `
        <select
          data-order-id="${Number(order.id)}"
          style="
            padding:11px 13px;
            border:1px solid #ddd;
            border-radius:8px;
            background:white;
            color:#222;
            font-size:14px;
            cursor:pointer;
          "
        >
          <option value="pending" selected>
            En attente
          </option>

          <option value="cancelled">
            Annuler la commande
          </option>
        </select>
      `
      : `<strong>${safe(orderStatusLabel(currentStatus))}</strong>`;

    return `
      <article style="
        padding:20px;
        margin-bottom:16px;
        border:1px solid #e5e5e5;
        border-radius:12px;
        background:#fff;
      ">
        <div style="
          display:flex;
          justify-content:space-between;
          align-items:flex-start;
          flex-wrap:wrap;
          gap:12px;
          margin-bottom:15px;
        ">
          <div>
            <h3 style="margin:0 0 7px;font-size:18px;">
              Commande #${Number(order.id)}
            </h3>

            <p style="
              margin:0;
              color:#888;
              font-size:13px;
            ">
              ${safe(date)}
            </p>
          </div>

          <strong style="font-size:19px;">
            ${total} €
          </strong>
        </div>

        <div style="
          padding:13px;
          background:#f8f8f8;
          border-radius:8px;
          margin-bottom:15px;
        ">
          <p style="
            margin:0 0 12px;
            font-size:13px;
            color:#777;
          ">
            CLIENT
          </p>

          <strong style="overflow-wrap:anywhere;">
            ${safe(order.customer_email)}
          </strong>
        </div>

        <div style="margin-bottom:18px;">
          <p style="
            margin:0 0 8px;
            font-size:13px;
            color:#777;
          ">
            ARTICLES COMMANDÉS
          </p>

          ${productsHTML}
        </div>

        <div style="
          display:flex;
          align-items:center;
          justify-content:space-between;
          flex-wrap:wrap;
          gap:12px;
          padding-top:14px;
          border-top:1px solid #eee;
        ">
          <div>
            <p style="
              margin:0 0 6px;
              font-size:13px;
              color:#777;
            ">
              STATUT DE LA COMMANDE
            </p>

            <strong>
              ${safe(orderStatusLabel(currentStatus))}
            </strong>
          </div>

          ${actionHTML}
        </div>
      </article>
    `;
  }).join("");
}

// ==========================================
// ANNULATION D'UNE COMMANDE EN ATTENTE
// ==========================================

async function updateOrderStatus(orderId, status) {
  if (!isAdmin) {
    alert("Accès administrateur nécessaire.");
    return;
  }

  if (status !== "pending" && status !== "cancelled") {
    alert("Seule l'annulation d'une commande en attente est autorisée ici.");
    await loadOrders();
    return;
  }

  const { data: currentOrder, error: checkError } = await supabaseClient
    .from("orders")
    .select("id, status")
    .eq("id", orderId)
    .maybeSingle();

  if (checkError || !currentOrder) {
    alert("Impossible de retrouver cette commande.");
    await loadOrders();
    return;
  }

  if (currentOrder.status !== "pending") {
    alert("Cette commande n'est plus en attente.");
    await loadOrders();
    return;
  }

  if (status === "pending") {
    await loadOrders();
    return;
  }

  if (!confirm("Annuler cette commande en attente ?")) {
    await loadOrders();
    return;
  }

  const { error } = await supabaseClient.rpc(
    "update_order_status",
    {
      p_order_id: orderId,
      p_status: "cancelled"
    }
  );

  if (error) {
    console.error("Erreur annulation commande :", error);

    alert(
      "Impossible d'annuler cette commande.\n\n" +
      error.message
    );

    await loadOrders();
    return;
  }

  await loadOrders();
  await loadProducts();

  alert("La commande #" + orderId + " a été annulée.");
}

// ==========================================
// MODIFIER UNE ANNONCE
// ==========================================

function editItem(id) {
  if (!isAdmin) return;

  const p = items.find(x =>
    String(x.id) === String(id)
  );

  if (!p || p.demo) return;

  editing = p.id;
  selectedPhoto = null;

  document.getElementById("name").value = p.name;
  document.getElementById("price").value = p.price;
  document.getElementById("cat").value = p.cat;
  document.getElementById("size").value = p.size;
  document.getElementById("condition").value = p.condition;
  document.getElementById("description").value = p.description;

  document.getElementById("formTitle").textContent =
    "Modifier l'article";

  document.getElementById("saveBtn").textContent =
    "Enregistrer les modifications";

  document.getElementById("admin").scrollIntoView({
    behavior: "smooth"
  });
}

// ==========================================
// MARQUER COMME VENDU
// ==========================================

async function toggleSold(id) {
  if (!isAdmin) return;

  const p = items.find(x =>
    String(x.id) === String(id)
  );

  if (!p || p.demo) return;

  const { error } = await supabaseClient
    .from("products")
    .update({ sold: !p.sold })
    .eq("id", id);

  if (error) {
    alert("Impossible de modifier le statut.");
    return;
  }

  await loadProducts();
}

// ==========================================
// SUPPRIMER UNE ANNONCE
// ==========================================

async function deleteItem(id) {
  if (!isAdmin) return;

  const p = items.find(x =>
    String(x.id) === String(id)
  );

  if (!p || p.demo) return;

  if (!confirm("Supprimer cette annonce ?")) return;

  const { error } = await supabaseClient
    .from("products")
    .delete()
    .eq("id", id);

  if (error) {
    alert("Impossible de supprimer cette annonce.");
    return;
  }

  await loadProducts();
  alert("Annonce supprimée !");
}

// ==========================================
// DEMARRAGE DU SITE
// ==========================================

async function init() {
  await loadProducts();

  // Vérifier si le client revient de PayPal
  await capturePayPalPayment();

  const { data } = await supabaseClient.auth.getSession();

  if (
    data.session &&
    data.session.user.id === ADMIN_UID
  ) {
    isAdmin = true;

    document.getElementById("admin").classList.add("open");
    manage();
    await loadOrders();
  }

  updateCart();
}

init();
