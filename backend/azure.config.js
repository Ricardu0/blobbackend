// ─── Credenciais Azure ────────────────────────────────────────────────────────
const CONNECTION_STRING =
    "DefaultEndpointsProtocol=https;AccountName=stocompnuvem2p1;AccountKey=ft6foTxIotQ3Bb7LWamtHK9B/ZWZqt+yeE+Zefpw/rZZ3hAqoMO0E/ciRe58povuHLd84YUc8Urb+ASt92dYSA==;EndpointSuffix=core.windows.net";

const ACCOUNT_NAME = "stocompnuvem2p1";

// ─── Nomes das tabelas e container ───────────────────────────────────────────
const TABLES = {
    produtos:   "ricardoproduto",
    clientes:   "ricardocliente",
    pedidos:    "ricardopedidos",
    contadores: "ricardocont",
};

const BLOB_CONTAINER = "ricardoproduto";

module.exports = { CONNECTION_STRING, ACCOUNT_NAME, TABLES, BLOB_CONTAINER };
