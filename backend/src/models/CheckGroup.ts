import { DataTypes, Model, Sequelize } from "sequelize";

export class CheckGroup extends Model {
  declare id: number;
  declare hashId: string;
  declare name: string;
  declare userId: number;
  declare createdAt: Date;
  declare updatedAt: Date;
}

export function initCheckGroup(sequelize: Sequelize): typeof CheckGroup {
  CheckGroup.init(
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
      userId: {
        type: DataTypes.INTEGER,
        allowNull: true,
        field: "user_id",
      },
    },
    {
      sequelize,
      tableName: "check_groups",
      underscored: true,
      timestamps: true,
    },
  );

  return CheckGroup;
}
