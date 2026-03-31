const express = require("express");
const storage = require("../storage");

const router = express.Router();

// GET /api/pedidos
router.get("/", async (req, res) => {
    try {
        const pedidos = await storage.listarPedidos();
        res.json(pedidos);
    } catch (e) {
        res.status(500).json({ erro: e.message });
    }
});

// GET /api/pedidos/:id
router.get("/:id", async (req, res) => {
    try {
        const todos = await storage.listarPedidos();
        const pedido = todos.find((p) => p.id === req.params.id);
        if (!pedido) return res.status(404).json({ erro: "Pedido não encontrado." });
        res.json(pedido);
    } catch (e) {
        res.status(500).json({ erro: e.message });
    }
});

// POST /api/pedidos — criar pedido (checkout)
router.post("/", async (req, res) => {
    try {
        const { clienteId, clienteNome, itens, pagamento, entrega } = req.body;

        // Validação básica
        if (!clienteId || !itens || !itens.length || !pagamento || !entrega) {
            return res.status(400).json({ erro: "Dados incompletos para processar o pedido." });
        }

        // Cálculo do Total (Segurança no lado do servidor)
        const totalCalculado = itens.reduce((acc, item) => {
            return acc + (Number(item.valor) * Number(item.quantidade));
        }, 0).toFixed(2);

        // Salva no Azure Storage (via storage.js)
        const id = await storage.criarPedido({
            clienteId,
            clienteNome,
            itens,
            total: totalCalculado,
            pagamento,
            entrega,
            data: new Date().toISOString()
        });

        // Retorna o objeto do pedido recém-criado
        const todos = await storage.listarPedidos();
        const pedido = todos.find((p) => p.id === id);

        res.status(201).json(pedido);
    } catch (e) {
        console.error("Erro ao criar pedido:", e.message);
        res.status(400).json({ erro: e.message });
    }
});

module.exports = router;