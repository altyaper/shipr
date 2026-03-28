import { DataTypes, Model, Sequelize } from "sequelize";

export class EnvironmentVariable extends Model {
  declare id: number;
  declare hashId: string;
  declare key: string;
  declare value: string;
  declare isSecret: boolean;
  declare userId: number | null;
  declare createdAt: Date;
  declare updatedAt: Date;
}

export function initEnvironmentVariable(sequelize: Sequelize): typeof EnvironmentVariable {
  EnvironmentVariable.init(
    {
      id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
      },
      hashId: {
        type: DataTypes.STRING(64),
        unique: true,
        allowNull: false,
        field: "hash_id",
      },
      key: {
        type: DataTypes.STRING(255),
        unique: true,
        allowNull: false,
      },
      value: {
        type: DataTypes.TEXT,
        allowNull: false,
      },
      isSecret: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
        field: "is_secret",
      },
      userId: {
        type: DataTypes.INTEGER,
        allowNull: true,
        field: "user_id",
      },
    },
    {
      sequelize,
      tableName: "environment_variables",
      underscored: true,
      timestamps: true,
    },
  );

  return EnvironmentVariable;
}
