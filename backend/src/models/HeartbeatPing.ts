import { DataTypes, Model, Sequelize } from "sequelize";

export class HeartbeatPing extends Model {
  declare id: number;
  declare hashId: string;
  declare heartbeatHashId: string;
  declare pingedAt: Date;
  declare method: string;
  declare userAgent: string | null;
  declare sourceIp: string | null;
  declare headers: Record<string, string>;
  declare fromStatus: string | null;
  declare toStatus: string | null;
}

export function initHeartbeatPing(sequelize: Sequelize): typeof HeartbeatPing {
  HeartbeatPing.init(
    {
      id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
      },
      hashId: {
        type: DataTypes.STRING(64),
        unique: true,
        allowNull: true,
        field: "hash_id",
      },
      heartbeatHashId: {
        type: DataTypes.STRING(64),
        allowNull: false,
        field: "heartbeat_hash_id",
      },
      pingedAt: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW,
        field: "pinged_at",
      },
      method: {
        type: DataTypes.STRING(10),
        allowNull: true,
        defaultValue: "GET",
      },
      userAgent: {
        type: DataTypes.TEXT,
        allowNull: true,
        field: "user_agent",
      },
      sourceIp: {
        type: DataTypes.STRING(45),
        allowNull: true,
        field: "source_ip",
      },
      headers: {
        type: DataTypes.JSONB,
        allowNull: false,
        defaultValue: {},
      },
      fromStatus: {
        type: DataTypes.STRING(20),
        allowNull: true,
        field: "from_status",
      },
      toStatus: {
        type: DataTypes.STRING(20),
        allowNull: true,
        field: "to_status",
      },
    },
    {
      sequelize,
      tableName: "heartbeat_pings",
      underscored: true,
      timestamps: false,
    },
  );

  return HeartbeatPing;
}
