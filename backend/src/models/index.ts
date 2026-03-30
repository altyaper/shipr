import sequelize from "../config/database";
import { User, initUser } from "./User";
import { Check, initCheck } from "./Check";
import { CheckRun, initCheckRun } from "./CheckRun";
import { Tag, initTag } from "./Tag";
import { CheckTag, initCheckTag } from "./CheckTag";
import { AlertChannel, initAlertChannel } from "./AlertChannel";
import { EnvironmentVariable, initEnvironmentVariable } from "./EnvironmentVariable";
import { TestErrorGroup, initTestErrorGroup } from "./TestErrorGroup";
import { Heartbeat, initHeartbeat } from "./Heartbeat";
import { HeartbeatPing, initHeartbeatPing } from "./HeartbeatPing";
import { ApiKey, initApiKey } from "./ApiKey";
import { CheckGroup, initCheckGroup } from "./CheckGroup";

initUser(sequelize);
initCheck(sequelize);
initCheckGroup(sequelize);
initCheckRun(sequelize);
initTag(sequelize);
initCheckTag(sequelize);
initAlertChannel(sequelize);
initEnvironmentVariable(sequelize);
initTestErrorGroup(sequelize);
initHeartbeat(sequelize);
initHeartbeatPing(sequelize);
initApiKey(sequelize);

// User associations
User.hasMany(Check, { foreignKey: "user_id" });
Check.belongsTo(User, { foreignKey: "user_id" });

User.hasMany(Heartbeat, { foreignKey: "user_id" });
Heartbeat.belongsTo(User, { foreignKey: "user_id" });

User.hasMany(ApiKey, { foreignKey: "user_id" });
ApiKey.belongsTo(User, { foreignKey: "user_id" });

User.hasMany(AlertChannel, { foreignKey: "user_id" });
AlertChannel.belongsTo(User, { foreignKey: "user_id" });

User.hasMany(EnvironmentVariable, { foreignKey: "user_id" });
EnvironmentVariable.belongsTo(User, { foreignKey: "user_id" });

User.hasMany(Tag, { foreignKey: "user_id" });
Tag.belongsTo(User, { foreignKey: "user_id" });

User.hasMany(CheckGroup, { foreignKey: "user_id" });
CheckGroup.belongsTo(User, { foreignKey: "user_id" });

CheckGroup.hasMany(Check, { foreignKey: "group_id" });
Check.belongsTo(CheckGroup, { foreignKey: "group_id" });

Check.hasMany(CheckRun, { foreignKey: "check_hash_id", sourceKey: "hashId" });
CheckRun.belongsTo(Check, { foreignKey: "check_hash_id", targetKey: "hashId" });

Check.hasMany(TestErrorGroup, { foreignKey: "check_hash_id", sourceKey: "hashId" });
TestErrorGroup.belongsTo(Check, { foreignKey: "check_hash_id", targetKey: "hashId" });

Check.belongsToMany(Tag, { through: CheckTag, foreignKey: "checkId", otherKey: "tagId", as: "tags" });
Tag.belongsToMany(Check, { through: CheckTag, foreignKey: "tagId", otherKey: "checkId", as: "checks" });

Heartbeat.hasMany(HeartbeatPing, { foreignKey: "heartbeat_hash_id", sourceKey: "hashId" });
HeartbeatPing.belongsTo(Heartbeat, { foreignKey: "heartbeat_hash_id", targetKey: "hashId" });

export { User, Check, CheckRun, Tag, CheckTag, AlertChannel, EnvironmentVariable, TestErrorGroup, Heartbeat, HeartbeatPing, ApiKey, CheckGroup };
