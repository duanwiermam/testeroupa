# Especificação de Segurança — Òsétúrá E-Commerce

## 1. Invariantes de Dados (Data Invariants)
1. **Isolamento de PII (`/users/{userId}`)**: Nenhum usuário autenticado pode ler, listar ou alterar o perfil de outro cliente. Apenas o próprio titular (`request.auth.uid == userId`) e administradores verificados (`isAdmin()`) têm acesso.
2. **Integridade de Pedidos (`/orders/{orderId}`)**:
   - Todo pedido recém-criado pelo cliente deve iniciar obrigatoriamente com `userId == request.auth.uid`, `status == 'Aguardando pagamento'` e `paymentStatus == 'pending'`.
   - O cliente nunca pode promover o próprio pedido para `Pagamento aprovado`, `Enviado` ou `Entregue` via cliente SDK; alterações de status de pagamento/entrega são exclusivas do administrador ou do servidor validado.
   - O cliente pode apenas registrar uma solicitação de troca/devolução (`returnRequest`) via ação explícita mantendo `status`, `total` e `userId` intactos.
3. **Moderação e Compra Verificada (`/reviews/{reviewId}`)**:
   - Avaliações criadas por clientes exigem autenticação com e-mail verificado, `userId == request.auth.uid`, nota inteira de `1` a `5`, e nascem obrigatoriamente com `approved == false` até aprovação administrativa.
4. **Proteção de Catálogo, Banners, Promoções e Conteúdo**:
   - Somente administradores (`isAdmin()`) podem criar, editar ou excluir produtos, banners, cupons e textos institucionais.
   - Clientes não autenticados não podem listar produtos não publicados (`published == false`) nem promoções inativas.
5. **Logs de Auditoria Imutáveis (`/auditLogs/{logId}`)**:
   - Somente administradores podem ler ou registrar logs; ninguém pode alterar ou excluir logs após a criação.
6. **Temporalidade e Chaves Estritas**:
   - `createdAt` e `updatedAt` validados via `request.time` no servidor Firestore.
   - Todos os documentos aplicam `hasAll(...)` e `hasOnly(...)` na criação e `affectedKeys().hasOnly(...)` em ações de atualização.

## 2. Payloads Adversariais ("Dirty Dozen")
1. **Shadow Field em Perfil**: `POST /users/u1` com `{ ..., role: "admin" }` -> `PERMISSION_DENIED`.
2. **Leitura Cruzada de PII**: Usuário B tentando `GET /users/userA` -> `PERMISSION_DENIED`.
3. **Listagem Geral de Clientes**: Usuário comum tentando `LIST /users` -> `PERMISSION_DENIED`.
4. **Autoaprovação de Pedido**: Cliente criando pedido com `status: "Pagamento aprovado"` -> `PERMISSION_DENIED`.
5. **Escalonamento de Status de Pedido**: Cliente atualizando `/orders/o1` mudando `status` para `"Entregue"` -> `PERMISSION_DENIED`.
6. **Spoofing de Identidade em Pedido**: Usuário A criando pedido com `userId: "userB"` -> `PERMISSION_DENIED`.
7. **Autoaprovação de Avaliação**: Cliente criando review com `approved: true` -> `PERMISSION_DENIED`.
8. **Nota Fora de Escala**: Cliente criando review com `rating: 99` -> `PERMISSION_DENIED`.
9. **Escrita Direta em Catálogo**: Cliente comum tentando criar ou alterar preço em `/products/p1` -> `PERMISSION_DENIED`.
10. **ID Poisoning**: Escrita com ID > 128 chars ou caracteres inválidos (`../../admin`) -> `PERMISSION_DENIED`.
11. **Adulteração de Log de Auditoria**: Qualquer usuário tentando `UPDATE` ou `DELETE` em `/auditLogs/l1` -> `PERMISSION_DENIED`.
12. **E-mail Não Verificado em Escrita Sensível**: Usuário com `email_verified: false` tentando criar pedido ou avaliação -> `PERMISSION_DENIED`.
