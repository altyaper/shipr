import { DataTypes, Model, Sequelize } from "sequelize";

export class HeartbeatPing extends Model {
  declare id: number;
  declare heartbeatHashId: string;
  declare pingedAt: Date;
}

export function initHeartbeatPing(sequelize: Sequelize): typeof HeartbeatPing {
  HeartbeatPing.init(
    {
      id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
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
