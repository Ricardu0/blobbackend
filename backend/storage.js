const { BlobServiceClient } = require("@azure/storage-blob");
const { TableClient, TableServiceClient } = require("@azure/data-tables");
const { CONNECTION_STRING, TABLES, BLOB_CONTAINER } = require("./azure.config");

// ══════════════════════════════════════════════════════════
//  BLOB STORAGE
// ══════════════════════════════════════════════════════════

const blobService = BlobServiceClient.fromConnectionString(CONNECTION_STRING);

async function initBlob() {
    const container = blobService.getContainerClient(BLOB_CONTAINER);
    await container.createIfNotExists({ access: "blob" });
    console.log(`✅ Blob container '${BLOB_CONTAINER}' pronto.`);
}

async function uploadImagem(fileName, buffer, mimeType) {
    const container = blobService.getContainerClient(BLOB_CONTAINER);
    const blob = container.getBlockBlobClient(fileName);
    await blob.uploadData(buffer, {
        blobHTTPHeaders: { blobContentType: mimeType },
    });
    return blob.url; // URL pública da imagem
}

async function deletarImagem(fileName) {
    const container = blobService.getContainerClient(BLOB_CONTAINER);
    await container.getBlockBlobClient(fileName).deleteIfExists();
}

// ══════════════════════════════════════════════════════════
//  TABLE STORAGE - helpers genéricos
// ══════════════════════════════════════════════════════════

function tableClient(nome) {
    return TableClient.fromConnectionString(CONNECTION_STRING, nome);
}

async function initTables() {
    const svc = TableServiceClient.fromConnectionString(CONNECTION_STRING);
    for (const nome of Object.values(TABLES)) {
        try {
            await svc.createTable(nome);
            console.log(`✅ Tabela '${nome}' criada.`);
        } catch (e) {
            if (e.statusCode === 409) {
                console.log(`ℹ️  Tabela '${nome}' já existe.`);
            } else {
                throw e;
            }
        }
    }
}

// ─── Auto-incremento simples via tabela ricardocont ──────────────────────────
async function proximoId(tipo) {
    const client = tableClient(TABLES.contadores);
    try {
        const entity = await client.getEntity("contador", tipo);
        const novoValor = Number(entity.valor) + 1;
        await client.updateEntity(
            { partitionKey: "contador", rowKey: tipo, valor: String(novoValor) },
            "Replace"
        );
        return String(novoValor);
    } catch (_) {
        // primeira vez
        await client.createEntity({
            partitionKey: "contador",
            rowKey: tipo,
            valor: "1",
        });
        return "1";
    }
}

// ══════════════════════════════════════════════════════════
//  PRODUTOS  (tabela: ricardoproduto)
// ══════════════════════════════════════════════════════════

function rowToProduto(e) {
    return {
        id:         e.rowKey,
        marca:      e.marca      || "",
        modelo:     e.modelo     || "",
        valor:      e.valor      || "0",
        quantidade: e.quantidade || "0",
        descricao:  e.descricao  || "",
        fotoUrl:    e.fotoUrl    || "",
        fotoBlob:   e.fotoBlob   || "",
    };
}

async function listarProdutos(filtros = {}) {
    const client = tableClient(TABLES.produtos);
    const lista = [];
    for await (const e of client.listEntities()) lista.push(rowToProduto(e));

    return lista.filter((p) => {
        if (filtros.marca    && !p.marca.toLowerCase().includes(filtros.marca.toLowerCase()))   return false;
        if (filtros.modelo   && !p.modelo.toLowerCase().includes(filtros.modelo.toLowerCase())) return false;
        if (filtros.precoMin && Number(p.valor) < Number(filtros.precoMin)) return false;
        if (filtros.precoMax && Number(p.valor) > Number(filtros.precoMax)) return false;
        return true;
    });
}

async function obterProduto(id) {
    const e = await tableClient(TABLES.produtos).getEntity("produto", id);
    return rowToProduto(e);
}

async function criarProduto(dados, fotoBuffer, fotoMime, fotoOriginal) {
    const id = await proximoId("produto");
    let fotoUrl = "", fotoBlob = "";

    if (fotoBuffer) {
        const ext = fotoOriginal.split(".").pop();
        fotoBlob = `produto_${id}.${ext}`;
        fotoUrl  = await uploadImagem(fotoBlob, fotoBuffer, fotoMime);
    }

    await tableClient(TABLES.produtos).createEntity({
        partitionKey: "produto",
        rowKey:       id,
        marca:        dados.marca,
        modelo:       dados.modelo,
        valor:        String(dados.valor),
        quantidade:   String(dados.quantidade),
        descricao:    dados.descricao || "",
        fotoUrl,
        fotoBlob,
    });

    return id;
}

async function atualizarProduto(id, dados, fotoBuffer, fotoMime, fotoOriginal) {
    const atual = await obterProduto(id);
    let { fotoUrl, fotoBlob } = atual;

    if (fotoBuffer) {
        if (fotoBlob) await deletarImagem(fotoBlob);
        const ext = fotoOriginal.split(".").pop();
        fotoBlob = `produto_${id}.${ext}`;
        fotoUrl  = await uploadImagem(fotoBlob, fotoBuffer, fotoMime);
    }

    await tableClient(TABLES.produtos).updateEntity(
        {
            partitionKey: "produto",
            rowKey:       id,
            marca:        dados.marca      || atual.marca,
            modelo:       dados.modelo     || atual.modelo,
            valor:        String(dados.valor      ?? atual.valor),
            quantidade:   String(dados.quantidade ?? atual.quantidade),
            descricao:    dados.descricao  || atual.descricao,
            fotoUrl,
            fotoBlob,
        },
        "Replace"
    );
}

async function deletarProduto(id) {
    const prod = await obterProduto(id);
    if (prod.fotoBlob) await deletarImagem(prod.fotoBlob);
    await tableClient(TABLES.produtos).deleteEntity("produto", id);
}

// ══════════════════════════════════════════════════════════
//  CLIENTES  (tabela: ricardocliente)
// ══════════════════════════════════════════════════════════

function rowToCliente(e) {
    return {
        id:       e.rowKey,
        nome:     e.nome     || "",
        email:    e.email    || "",
        telefone: e.telefone || "",
        cpf:      e.cpf      || "",
        endereco: e.endereco || "",
        senha:    e.senha    || "",
    };
}

async function listarClientes() {
    const lista = [];
    for await (const e of tableClient(TABLES.clientes).listEntities())
        lista.push(rowToCliente(e));
    return lista;
}

async function obterCliente(id) {
    const e = await tableClient(TABLES.clientes).getEntity("cliente", id);
    return rowToCliente(e);
}

async function obterClientePorEmail(email) {
    const todos = await listarClientes();
    return todos.find((c) => c.email === email) || null;
}

async function criarCliente(dados) {
    const id = await proximoId("cliente");
    await tableClient(TABLES.clientes).createEntity({
        partitionKey: "cliente",
        rowKey:       id,
        nome:         dados.nome,
        email:        dados.email,
        telefone:     dados.telefone || "",
        cpf:          dados.cpf      || "",
        endereco:     dados.endereco || "",
        senha:        dados.senha    || "",
    });
    return id;
}

async function atualizarCliente(id, dados) {
    const atual = await obterCliente(id);
    await tableClient(TABLES.clientes).updateEntity(
        {
            partitionKey: "cliente",
            rowKey:       id,
            nome:         dados.nome     || atual.nome,
            email:        atual.email,                    // email não muda
            telefone:     dados.telefone || atual.telefone,
            cpf:          atual.cpf,
            endereco:     dados.endereco || atual.endereco,
            senha:        dados.senha    || atual.senha,
        },
        "Replace"
    );
}

async function deletarCliente(id) {
    await tableClient(TABLES.clientes).deleteEntity("cliente", id);
}

// ══════════════════════════════════════════════════════════
//  PEDIDOS  (tabela: ricardopedido)
// ══════════════════════════════════════════════════════════

function rowToPedido(e) {
    let itens = [];
    try { itens = JSON.parse(e.itens || "[]"); } catch (_) {}
    return {
        id:          e.rowKey,
        clienteId:   e.clienteId   || "",
        clienteNome: e.clienteNome || "",
        itens,
        total:       e.total      || "0",
        pagamento:   e.pagamento  || "",
        entrega:     e.entrega    || "",
        status:      e.status     || "pendente",
        data:        e.data       || "",
    };
}

async function listarPedidos() {
    const lista = [];
    for await (const e of tableClient(TABLES.pedidos).listEntities())
        lista.push(rowToPedido(e));
    return lista.sort((a, b) => Number(b.id) - Number(a.id));
}

async function listarPedidosCliente(clienteId) {
    const todos = await listarPedidos();
    return todos.filter((p) => p.clienteId === clienteId);
}

async function criarPedido(dados) {
    const id = await proximoId("pedido");
    const prodClient = tableClient(TABLES.produtos);

    // Valida estoque e deduz quantidade
    for (const item of dados.itens) {
        const prod = await obterProduto(item.produtoId);
        const nova  = Number(prod.quantidade) - Number(item.quantidade);
        if (nova < 0)
            throw new Error(`Estoque insuficiente: ${prod.marca} ${prod.modelo}`);

        await prodClient.updateEntity(
            {
                partitionKey: "produto",
                rowKey:       item.produtoId,
                marca:        prod.marca,
                modelo:       prod.modelo,
                valor:        prod.valor,
                quantidade:   String(nova),
                descricao:    prod.descricao,
                fotoUrl:      prod.fotoUrl,
                fotoBlob:     prod.fotoBlob,
            },
            "Replace"
        );
    }

    await tableClient(TABLES.pedidos).createEntity({
        partitionKey: "pedido",
        rowKey:       id,
        clienteId:    dados.clienteId,
        clienteNome:  dados.clienteNome,
        itens:        JSON.stringify(dados.itens),
        total:        String(dados.total),
        pagamento:    dados.pagamento,
        entrega:      dados.entrega,
        status:       "confirmado",
        data:         new Date().toISOString(),
    });

    return id;
}

module.exports = {
    // init
    initBlob,
    initTables,
    // produtos
    listarProdutos,
    obterProduto,
    criarProduto,
    atualizarProduto,
    deletarProduto,
    // clientes
    listarClientes,
    obterCliente,
    obterClientePorEmail,
    criarCliente,
    atualizarCliente,
    deletarCliente,
    // pedidos
    listarPedidos,
    listarPedidosCliente,
    criarPedido,
};
