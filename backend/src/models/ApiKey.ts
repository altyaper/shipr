import { DataTypes, Model, Sequelize } from "sequelize";

export class ApiKey extends Model {
  declare id: number;
  declare hashId: string;
  declare userId: number;
  declare name: string;
  declare keyHash: string;
  declare keyPrefix: string;
  declare createdAt: Date;
  declare updatedAt: Date;
}

export function initApiKey(sequelize: Sequelize): typeof ApiKey {
  ApiKey.init(
    {
      id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
      },
      hashId: {
        type: DataTypes.STRING(32),
        unique: true,
        allowNull: false,
        field: "hash_id",
      },
      userId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        field: "user_id",
      },
      name: {
        type: DataTypes.STRING(255),
        allowNull: false,
      },
      keyHash: {
        type: DataTypes.STRING(255),
        allowNull: false,
        field: "key_hash",
      },
      keyPrefix: {
        type: DataTypes.STRING(8),
        allowNull: false,
        field: "key_prefix",
      },
    },
    {
      sequelize,
      tableName: "api_keys",
      underscored: true,
      timestamps: true,
    },
  );

  return ApiKey;
}
