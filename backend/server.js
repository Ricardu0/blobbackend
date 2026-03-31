const express = require("express");
const cors = require("cors");
const { initBlob, initTables } = require("./storage");

const app = express();
// ✅ Usar variável de ambiente para a porta (fallback para 3001)
const PORT = process.env.PORT || 3001;

// ─── Middlewares ──────────────────────────────────────────────────────────────
app.use(cors());                          // libera CORS pro React na porta 3000
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static("public"));        // arquivos estáticos depois dos middlewares (opcional, mas ordem não crítica)

// ─── Rotas ───────────────────────────────────────────────────────────────────
app.use("/api/produtos", require("./routes/produtos"));
app.use("/api/clientes", require("./routes/clientes"));
app.use("/api/pedidos", require("./routes/pedidos"));

// Health check – pode ser usado por orquestradores como Azure App Service
app.get("/", (req, res) => res.json({ status: "ok", msg: "TechStore API rodando!" }));
app.get("/health", (req, res) => res.json({ status: "healthy" }));

// ─── Start ────────────────────────────────────────────────────────────────────
async function start() {
    console.log("🔄 Inicializando Azure Storage...");
    try {
        // Garantir que a inicialização do storage seja concluída antes de subir o servidor
        await initTables();
        await initBlob();
        console.log("✅ Storage inicializado com sucesso.");
    } catch (storageError) {
        console.error("❌ Erro ao inicializar o Storage:", storageError.message);
        process.exit(1); // encerra o processo se o storage não puder ser configurado
    }

    const server = app.listen(PORT, () => {
        console.log(`\n🚀 Backend rodando em http://localhost:${PORT}`);
        console.log(`   Rotas disponíveis:`);
        console.log(`   GET    /api/produtos`);
        console.log(`   POST   /api/produtos`);
        console.log(`   PUT    /api/produtos/:id`);
        console.log(`   DELETE /api/produtos/:id`);
        console.log(`   GET    /api/clientes`);
        console.log(`   POST   /api/clientes`);
        console.log(`   POST   /api/clientes/login`);
        console.log(`   PUT    /api/clientes/:id`);
        console.log(`   DELETE /api/clientes/:id`);
        console.log(`   GET    /api/clientes/:id/pedidos`);
        console.log(`   GET    /api/pedidos`);
        console.log(`   POST   /api/pedidos`);
    });

    // Tratamento de erros no servidor HTTP
    server.on("error", (err) => {
        console.error("❌ Erro no servidor HTTP:", err.message);
        process.exit(1);
    });
}

start().catch((e) => {
    console.error("❌ Erro fatal ao iniciar:", e.message);
    process.exit(1);
});