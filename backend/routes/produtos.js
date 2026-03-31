const express = require("express");
const multer  = require("multer");
const storage = require("../storage");

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } });

// GET /api/produtos?marca=&modelo=&precoMin=&precoMax=
router.get("/", async (req, res) => {
    try {
        const produtos = await storage.listarProdutos(req.query);
        res.json(produtos);
    } catch (e) {
        res.status(500).json({ erro: e.message });
    }
});

// GET /api/produtos/:id
router.get("/:id", async (req, res) => {
    try {
        const produto = await storage.obterProduto(req.params.id);
        res.json(produto);
    } catch (e) {
        res.status(404).json({ erro: "Produto não encontrado." });
    }
});

// POST /api/produtos   (multipart/form-data)
router.post("/", upload.single("foto"), async (req, res) => {
    try {
        const { marca, modelo, valor, quantidade, descricao } = req.body;
        if (!marca || !modelo || !valor || !quantidade)
            return res.status(400).json({ erro: "Campos obrigatórios: marca, modelo, valor, quantidade." });

        const buf  = req.file ? req.file.buffer       : null;
        const mime = req.file ? req.file.mimetype     : null;
        const orig = req.file ? req.file.originalname : null;

        const id = await storage.criarProduto({ marca, modelo, valor, quantidade, descricao }, buf, mime, orig);
        const produto = await storage.obterProduto(id);
        res.status(201).json(produto);
    } catch (e) {
        res.status(500).json({ erro: e.message });
    }
});

// PUT /api/produtos/:id  (multipart/form-data)
router.put("/:id", upload.single("foto"), async (req, res) => {
    try {
        const buf  = req.file ? req.file.buffer       : null;
        const mime = req.file ? req.file.mimetype     : null;
        const orig = req.file ? req.file.originalname : null;

        await storage.atualizarProduto(req.params.id, req.body, buf, mime, orig);
        const produto = await storage.obterProduto(req.params.id);
        res.json(produto);
    } catch (e) {
        res.status(500).json({ erro: e.message });
    }
});

// DELETE /api/produtos/:id
router.delete("/:id", async (req, res) => {
    try {
        await storage.deletarProduto(req.params.id);
        res.json({ ok: true });
    } catch (e) {
        res.status(500).json({ erro: e.message });
    }
});

module.exports = router;
