import { Sequelize } from "sequelize";

const sequelize = new Sequelize({
  dialect: "postgres",
  host: process.env.DB_HOST || "localhost",
  port: parseInt(process.env.DB_PORT || "5432", 10),
  database: process.env.DB_NAME || "shipr_db",
  username: process.env.DB_USER || process.env.USER || "postgres",
  password: process.env.DB_PASSWORD || "",
  logging: false,
});

export async function testConnection(): Promise<void> {
  await sequelize.authenticate();
}

export default sequelize;
