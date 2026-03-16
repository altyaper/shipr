import { DataTypes, Model, Sequelize } from "sequelize";

export class CheckRun extends Model {
  declare id: number;
  declare checkHashId: string;
  declare status: string;
  declare durationMs: number | null;
  declare createdAt: Date;
}

export function initCheckRun(sequelize: Sequelize): typeof CheckRun {
  CheckRun.init(
    {
      id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
      },
      checkHashId: {
        type: DataTypes.STRING(32),
        allowNull: false,
        field: "check_hash_id",
        references: {
          model: "checks",
          key: "hash_id",
        },
        onDelete: "CASCADE",
      },
      status: {
        type: DataTypes.STRING(20),
        allowNull: false,
      },
      durationMs: {
        type: DataTypes.INTEGER,
        allowNull: true,
        field: "duration_ms",
      },
    },
    {
      sequelize,
      tableName: "check_runs",
      underscored: true,
      timestamps: true,
      updatedAt: false,
    },
  );

  return CheckRun;
}
