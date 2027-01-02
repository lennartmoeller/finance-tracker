import {
  createServer,
  type IncomingMessage,
  type ServerResponse,
} from "node:http";
import { implement, ORPCError } from "@orpc/server";
import { RPCHandler } from "@orpc/server/node";
import {
  ResponseHeadersPlugin,
  SimpleCsrfProtectionHandlerPlugin,
  type ResponseHeadersPluginContext,
} from "@orpc/server/plugins";
import pg from "pg";
import { contract } from "@finance-tracker/shared/contract";
import { annotateTransaction } from "./annotations.ts";
import {
  createAccount,
  listAccounts,
  removeAccount,
  updateAccount,
} from "./accounts.ts";
import { createBrand, listBrands, removeBrand, updateBrand } from "./brands.ts";
import {
  createCategory,
  listCategories,
  removeCategory,
  updateCategory,
} from "./categories.ts";
import {
  createDismissedBrandSuggestion,
  listDismissedBrandSuggestions,
  removeDismissedBrandSuggestion,
} from "./dismissed-brand-suggestions.ts";
import { fetchMissingLogos, requestedLogo, storedLogo } from "./logos.ts";
import {
  checkPasskey,
  createPasskey,
  isPasskeySet,
  removePasskey,
  requestPasskey,
  requestPasskeyCreation,
} from "./passkey.ts";
import {
  checkPassword,
  createPassword,
  isPasswordSet,
  updatePassword,
} from "./password.ts";
import { fillPrices, listPrices } from "./prices.ts";
import { continueSession, endSession, startSession } from "./sessions.ts";
import { readSettings, updateSettings } from "./settings.ts";
import { sync } from "./sync.ts";
import {
  excludeTransfers,
  pinTransfer,
  releaseTransfers,
} from "./transfer-corrections.ts";
import { listTransactions } from "./transactions.ts";

const { DATABASE_URL, API_TOKEN, LOGO_DEV_SECRET_KEY, ORIGIN } = process.env;
if (!DATABASE_URL || !API_TOKEN || !LOGO_DEV_SECRET_KEY || !ORIGIN)
  throw new Error(
    "Set DATABASE_URL, API_TOKEN, LOGO_DEV_SECRET_KEY and ORIGIN.",
  );

// node-postgres reads a date as a local midnight, which shifts its day in other time zones.
pg.types.setTypeParser(pg.types.builtins.DATE, (date) => date);
const db = new pg.Pool({ connectionString: DATABASE_URL });

const bearer = `Bearer ${API_TOKEN}`;

async function refusal(headers: Headers) {
  const authorization = headers.get("authorization");
  if (authorization)
    return authorization === bearer
      ? undefined
      : new ORPCError("UNAUTHORIZED", {
          message: "The backend rejected the API token.",
        });
  if (await continueSession(db, headers)) return undefined;
  return (await isPasswordSet(db))
    ? new ORPCError("UNAUTHORIZED", { message: "Sign in to see your data." })
    : new ORPCError("UNINITIALIZED", {
        status: 401,
        message: "Set a password first.",
      });
}

const open = implement(contract).$context<
  ResponseHeadersPluginContext & { headers: Headers }
>();
const os = open.use(async ({ context, next }) => {
  const refused = await refusal(context.headers);
  if (refused) throw refused;
  return next();
});

const handler = new RPCHandler(
  open.router({
    session: {
      create: open.session.create.handler(async ({ input, context }) => {
        await checkPassword(db, input.password);
        await startSession(db, context.resHeaders);
      }),
      requestPasskey: open.session.requestPasskey.handler(() =>
        requestPasskey(ORIGIN),
      ),
      createByPasskey: open.session.createByPasskey.handler(
        async ({ input, context }) => {
          await checkPasskey(db, ORIGIN, input);
          await startSession(db, context.resHeaders);
        },
      ),
      remove: os.session.remove.handler(({ context }) =>
        endSession(db, context.headers, context.resHeaders),
      ),
    },
    password: {
      create: os.password.create.handler(({ input }) =>
        createPassword(db, input.password),
      ),
      check: os.password.check.handler(({ input }) =>
        checkPassword(db, input.currentPassword),
      ),
      update: os.password.update.handler(async ({ input, context }) => {
        await checkPassword(db, input.currentPassword);
        await updatePassword(db, input.password);
        await startSession(db, context.resHeaders);
      }),
    },
    passkey: {
      exists: os.passkey.exists.handler(() => isPasskeySet(db)),
      requestCreation: os.passkey.requestCreation.handler(async ({ input }) => {
        await checkPassword(db, input.currentPassword);
        return requestPasskeyCreation(ORIGIN);
      }),
      create: os.passkey.create.handler(({ input }) =>
        createPasskey(db, ORIGIN, input),
      ),
      remove: os.passkey.remove.handler(async ({ input }) => {
        await checkPassword(db, input.currentPassword);
        await removePasskey(db);
      }),
    },
    account: {
      create: os.account.create.handler(({ input }) =>
        createAccount(db, input),
      ),
      list: os.account.list.handler(() => listAccounts(db)),
      update: os.account.update.handler(({ input }) =>
        updateAccount(db, input),
      ),
      remove: os.account.remove.handler(({ input }) =>
        removeAccount(db, input),
      ),
    },
    sync: os.sync.handler(({ input }) => sync(db, input)),
    transaction: {
      list: os.transaction.list.handler(() => {
        fetchMissingLogos(db, LOGO_DEV_SECRET_KEY);
        return listTransactions(db);
      }),
      annotate: os.transaction.annotate.handler(({ input }) =>
        annotateTransaction(db, input),
      ),
    },
    transfer: {
      pin: os.transfer.pin.handler(({ input }) => pinTransfer(db, input)),
      exclude: os.transfer.exclude.handler(({ input }) =>
        excludeTransfers(db, input),
      ),
      release: os.transfer.release.handler(({ input }) =>
        releaseTransfers(db, input),
      ),
    },
    brand: {
      list: os.brand.list.handler(() => {
        fetchMissingLogos(db, LOGO_DEV_SECRET_KEY);
        return listBrands(db);
      }),
      create: os.brand.create.handler(({ input }) => createBrand(db, input)),
      update: os.brand.update.handler(({ input }) => updateBrand(db, input)),
      remove: os.brand.remove.handler(({ input }) => removeBrand(db, input)),
    },
    category: {
      list: os.category.list.handler(() => listCategories(db)),
      create: os.category.create.handler(({ input }) =>
        createCategory(db, input),
      ),
      update: os.category.update.handler(({ input }) =>
        updateCategory(db, input),
      ),
      remove: os.category.remove.handler(({ input }) =>
        removeCategory(db, input),
      ),
    },
    dismissedBrandSuggestion: {
      list: os.dismissedBrandSuggestion.list.handler(() =>
        listDismissedBrandSuggestions(db),
      ),
      create: os.dismissedBrandSuggestion.create.handler(({ input }) =>
        createDismissedBrandSuggestion(db, input),
      ),
      remove: os.dismissedBrandSuggestion.remove.handler(({ input }) =>
        removeDismissedBrandSuggestion(db, input),
      ),
    },
    price: {
      fill: os.price.fill.handler(() => fillPrices(db)),
      list: os.price.list.handler(() => listPrices(db)),
    },
    settings: {
      get: os.settings.get.handler(() => readSettings(db)),
      update: os.settings.update.handler(({ input }) =>
        updateSettings(db, input),
      ),
    },
  }),
  {
    plugins: [
      new SimpleCsrfProtectionHandlerPlugin(),
      new ResponseHeadersPlugin(),
    ],
  },
);

async function respond(request: IncomingMessage, response: ServerResponse) {
  const headers = new Headers({
    authorization: request.headers.authorization ?? "",
    cookie: request.headers.cookie ?? "",
  });
  const logo = requestedLogo(request.url);
  if (!logo) {
    const { matched } = await handler.handle(request, response, {
      prefix: "/rpc",
      context: { headers },
    });
    if (!matched) response.writeHead(404).end();
    return;
  }
  if (await refusal(headers)) {
    response.writeHead(401).end();
    return;
  }
  const image = await storedLogo(db, logo);
  if (!image) {
    response.writeHead(404).end();
    return;
  }
  // A logo's id never gets another image, so the browser may keep it for good.
  response
    .writeHead(200, {
      "content-type": "image/png",
      "cache-control": "private, max-age=31536000, immutable",
    })
    .end(image);
}

createServer((request, response) => {
  respond(request, response).catch((error: unknown) => {
    console.error(error);
    response.writeHead(500).end();
  });
}).listen(3000);
