const config = {
  client: 'mysql2',
  connection: {
    host: 'localhost',
    database: 'excalidraw',
    user: 'root',
    password: 'excalidraw',
  },
  pool: {
    min: 2,
    max: 10,
  },
  migrations: {
    tableName: 'knex_migrations',
  },
}

export default {
  development: config,
  testing: config,
  production: config
}