const express = require("express");
const storage = require("../storage");

const router = express.Router();

// ─── LISTAR CLIENTES ─────────────────────────────────────────────────────────
router.get("/", async (req, res) => {
    try {
        const clientes = await storage.listarClientes();
        // Não retorna senha na listagem por segurança
        res.json(clientes.map(({ senha, ...c }) => c));
    } catch (e) {
        res.status(500).json({ erro: e.message });
    }
});

// ─── OBTER CLIENTE ESPECÍFICO ────────────────────────────────────────────────
router.get("/:id", async (req, res) => {
    try {
        const { senha, ...cliente } = await storage.obterCliente(req.params.id);
        res.json(cliente);
    } catch (e) {
        res.status(404).json({ erro: "Cliente não encontrado." });
    }
});

// ─── HISTÓRICO DE PEDIDOS DO CLIENTE ────────────────────────────────────────
// IMPORTANTE: Esta é a única rota de pedidos que deve existir aqui.
// O ':id' aqui recebe o email enviado pelo front-end.
router.get("/:id/pedidos", async (req, res) => {
    try {
        const identificadorProcurado = req.params.id;
        const todosPedidos = await storage.listarPedidos();

        // Filtra os pedidos comparando o clienteId (e-mail) salvo no checkout
        const pedidosDoCliente = todosPedidos.filter(p =>
            p.clienteId === identificadorProcurado
        );

        res.json(pedidosDoCliente);
    } catch (e) {
        res.status(500).json({ erro: e.message });
    }
});

// ─── CADASTRO DE CLIENTE ────────────────────────────────────────────────────
router.post("/", async (req, res) => {
    try {
        const { nome, email, senha, telefone, cpf, endereco } = req.body;
        if (!nome || !email || !senha)
            return res.status(400).json({ erro: "Campos obrigatórios: nome, email, senha." });

        const existe = await storage.obterClientePorEmail(email);
        if (existe) return res.status(409).json({ erro: "Email já cadastrado." });

        const id = await storage.criarCliente({ nome, email, senha, telefone, cpf, endereco });
        const { senha: _, ...cliente } = await storage.obterCliente(id);
        res.status(201).json(cliente);
    } catch (e) {
        res.status(500).json({ erro: e.message });
    }
});

// ─── LOGIN ──────────────────────────────────────────────────────────────────
router.post("/login", async (req, res) => {
    try {
        const { email, senha } = req.body;
        const cliente = await storage.obterClientePorEmail(email);
        if (!cliente || cliente.senha !== senha)
            return res.status(401).json({ erro: "Email ou senha inválidos." });

        const { senha: _, ...dados } = cliente;
        res.json(dados);
    } catch (e) {
        res.status(500).json({ erro: e.message });
    }
});

// ─── ATUALIZAR CLIENTE ──────────────────────────────────────────────────────
router.put("/:id", async (req, res) => {
    try {
        const { nome, telefone, endereco, senhaAtual, novaSenha } = req.body;

        if (novaSenha) {
            const atual = await storage.obterCliente(req.params.id);
            if (atual.senha !== senhaAtual)
                return res.status(400).json({ erro: "Senha atual incorreta." });
        }

        await storage.atualizarCliente(req.params.id, {
            nome,
            telefone,
            endereco,
            senha: novaSenha || undefined,
        });

        const { senha: _, ...cliente } = await storage.obterCliente(req.params.id);
        res.json(cliente);
    } catch (e) {
        res.status(500).json({ erro: e.message });
    }
});

// ─── DELETAR CLIENTE ────────────────────────────────────────────────────────
router.delete("/:id", async (req, res) => {
    try {
        await storage.deletarCliente(req.params.id);
        res.json({ ok: true });
    } catch (e) {
        res.status(500).json({ erro: e.message });
    }
});

module.exports = router;