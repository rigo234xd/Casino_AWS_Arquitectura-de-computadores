import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import {
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  UpdateCommand,
  QueryCommand,
  ScanCommand,
} from '@aws-sdk/lib-dynamodb';

const client = new DynamoDBClient({});
export const ddb = DynamoDBDocumentClient.from(client);

const USERS_TABLE = process.env.USERS_TABLE || 'casino-users';
const HISTORY_TABLE = process.env.HISTORY_TABLE || 'casino-history';

// ---- Usuarios ----

// Busca un usuario por su nombre (clave primaria de la tabla)
export async function getUserByUsername(username) {
  const result = await ddb.send(
    new GetCommand({
      TableName: USERS_TABLE,
      Key: { username },
    })
  );
  return result.Item || null;
}

// Crea un usuario nuevo. Falla si el username ya existe (evita condiciones de carrera).
export async function createUser(user) {
  await ddb.send(
    new PutCommand({
      TableName: USERS_TABLE,
      Item: user,
      ConditionExpression: 'attribute_not_exists(username)',
    })
  );
  return user;
}

// Lista todos los usuarios (solo para el panel de administrador; el proyecto
// es de escala reducida, así que un Scan es aceptable aquí).
export async function listAllUsers() {
  const items = [];
  let ExclusiveStartKey;
  do {
    const result = await ddb.send(
      new ScanCommand({ TableName: USERS_TABLE, ExclusiveStartKey })
    );
    items.push(...(result.Items || []));
    ExclusiveStartKey = result.LastEvaluatedKey;
  } while (ExclusiveStartKey);
  return items;
}

// Suma (o resta, si delta es negativo) al saldo del usuario de forma atómica.
// Si delta es negativo, exige que el saldo actual alcance para cubrirlo
// (evita saldos negativos por condiciones de carrera). Devuelve el saldo nuevo.
export async function adjustUserBalance(username, delta) {
  const params = {
    TableName: USERS_TABLE,
    Key: { username },
    UpdateExpression: 'ADD saldo :delta',
    ExpressionAttributeValues: { ':delta': delta },
    ReturnValues: 'UPDATED_NEW',
  };

  if (delta < 0) {
    params.ConditionExpression = 'saldo >= :minimo';
    params.ExpressionAttributeValues[':minimo'] = -delta;
  }

  const result = await ddb.send(new UpdateCommand(params));
  return result.Attributes.saldo;
}

// ---- Historial de movimientos ----

// entry: { juego, tipo, monto, detalle }
export async function addHistoryEntry(userId, entry) {
  const item = {
    userId,
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    fecha: new Date().toISOString(),
    ...entry,
  };
  await ddb.send(new PutCommand({ TableName: HISTORY_TABLE, Item: item }));
  return item;
}

// Historial de UN usuario (más reciente primero), limitado a `limit` entradas.
export async function getHistoryForUser(userId, limit = 30) {
  const result = await ddb.send(
    new QueryCommand({
      TableName: HISTORY_TABLE,
      KeyConditionExpression: 'userId = :uid',
      ExpressionAttributeValues: { ':uid': userId },
      ScanIndexForward: false,
      Limit: limit,
    })
  );
  return result.Items || [];
}

// Todo el historial de todos los usuarios (para agregados del panel admin).
export async function getAllHistory() {
  const items = [];
  let ExclusiveStartKey;
  do {
    const result = await ddb.send(
      new ScanCommand({ TableName: HISTORY_TABLE, ExclusiveStartKey })
    );
    items.push(...(result.Items || []));
    ExclusiveStartKey = result.LastEvaluatedKey;
  } while (ExclusiveStartKey);
  return items;
}
