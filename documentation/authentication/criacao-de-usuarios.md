# Criação de usuários pelo servidor

Este guia explica como criar usuários na aplicação por meio do terminal do
servidor. Os comandos pressupõem que a aplicação esteja em execução com o
arquivo de exemplo `docker-compose.production.example.yml` e que o backend
esteja acessível em `127.0.0.1:8080` no próprio servidor.

## 1. Criar o primeiro administrador

Se já existe uma conta de administrador, pule para o próximo passo.

Na pasta do projeto no servidor, edite o arquivo `.env.production` e preencha
os campos `BOOTSTRAP_ADMIN_NAME`, `BOOTSTRAP_ADMIN_SURNAME`,
`BOOTSTRAP_ADMIN_EMAIL`, `BOOTSTRAP_ADMIN_CPF` e
`BOOTSTRAP_ADMIN_PASSWORD`. Informe um CPF válido e uma senha de pelo menos
12 caracteres. Defina também:

```dotenv
BOOTSTRAP_ADMIN_ENABLED=true
```

Inicie ou recrie o backend:

```bash
docker compose --env-file .env.production -f docker-compose.production.example.yml up -d backend
```

Na inicialização, o backend cria essa conta somente se o banco ainda não tiver
nenhum usuário com papel `ADMIN`. Se já existir qualquer administrador, o
bootstrap é ignorado, mesmo que o e-mail configurado seja diferente.

Verifique se o administrador consegue entrar usando o passo 2. Em seguida,
altere `BOOTSTRAP_ADMIN_ENABLED` para `false`, apague os dados de bootstrap do
arquivo e execute o mesmo comando novamente para recriar o backend.

## 2. Obter um token de acesso

No terminal do servidor, crie o arquivo `login.json`:

```bash
umask 077
nano login.json
```

Preencha com as credenciais do administrador:

```json
{
  "email": "EMAIL_DO_ADMINISTRADOR",
  "password": "SENHA_DO_ADMINISTRADOR"
}
```

Salve o arquivo e execute:

```bash
chmod 600 login.json
curl -X POST http://127.0.0.1:8080/auth/login \
  -H "Content-Type: application/json" \
  --data-binary @login.json
```

Na resposta, copie o valor de `accessToken`. A resposta também contém um
`refreshToken`: mantenha ambos em sigilo. Se o token de acesso expirar, faça
login novamente.

## 3. Criar o usuário

Crie o arquivo `usuario.json`:

```bash
nano usuario.json
```

Preencha os dados:

```json
{
  "name": "NOME",
  "surname": "SOBRENOME",
  "email": "EMAIL_DO_USUARIO",
  "cpf": "CPF_VALIDO",
  "password": "SENHA_FORTE_COM_PELO_MENOS_12_CARACTERES",
  "role": "EVALUATOR"
}
```

Use um CPF válido e uma senha de pelo menos 12 caracteres. Em `role`, use
`EVALUATOR` para avaliador ou `ADMIN` para administrador.

Proteja o arquivo e informe o token quando solicitado:

```bash
chmod 600 usuario.json
read -r -s -p "Cole o accessToken: " TOKEN
printf '\n'
```

Execute a solicitação e, em seguida, remova o token da variável do terminal:

```bash
curl -i -X POST http://127.0.0.1:8080/users \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  --data-binary @usuario.json
unset TOKEN
```

A resposta `201 Created` indica que o usuário foi criado. Uma resposta `401`
pode indicar que o token está ausente, inválido ou expirado; `403` indica
falta de permissão de administrador; e `400` indica dados inválidos.

## 4. Remover os arquivos de credenciais

Os arquivos contêm senhas. Remova-os após o uso:

```bash
rm login.json usuario.json
```

Não envie senhas ou tokens por e-mail. Os usuários criados permanecem no banco
de dados enquanto o volume é preservado. Não execute `docker compose down -v`,
pois esse comando remove o volume.
