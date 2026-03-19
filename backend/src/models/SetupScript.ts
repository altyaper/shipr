import { DataTypes, Model, Sequelize } from "sequelize";

export class SetupScript extends Model {
  declare id: number;
  declare hashId: string;
  declare name: string;
  declare scriptContent: string;
  declare description: string | null;
  declare createdAt: Date;
  declare updatedAt: Date;
}

export function initSetupScript(sequelize: Sequelize): typeof SetupScript {
  SetupScript.init(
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
      name: {
        type: DataTypes.STRING(255),
        allowNull: false,
      },
      scriptContent: {
        type: DataTypes.TEXT,
        allowNull: false,
        field: "script_content",
      },
      description: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
    },
    {
      sequelize,
      tableName: "setup_scripts",
      underscored: true,
      timestamps: true,
    },
  );

  return SetupScript;
}
