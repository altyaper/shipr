import { DataTypes, Model, Sequelize } from "sequelize";
import type { PlaywrightTestReport } from "../types/job";

export class CheckRun extends Model {
  declare id: number;
  declare checkHashId: string;
  declare status: string;
  declare durationMs: number | null;
  declare logs: string | null;
  declare report: PlaywrightTestReport | null;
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
      logs: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      report: {
        type: DataTypes.JSONB,
        allowNull: true,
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
