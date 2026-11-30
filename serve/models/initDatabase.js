// [联调新增] Sequelize 建表、关联与可重复执行的基础数据初始化。
const fs = require('fs');
const path = require('path');
const { DataTypes } = require('sequelize');
const {
    sequelize,
    User,
    Weather,
} = require('./sequelize');
const Argon2 = require('../utils/argon2');

const uploadDirectory = path.join(__dirname, '../public/files');

const isoMoment = (date = new Date()) => date.toISOString();

// 初始化天气数据（日记功能的字典表，不属于演示数据）
async function seedWeather() {
    const weatherList = [
        ['晴天', 'weather/sun.svg'],
        ['多云', 'weather/cloudy.svg'],
        ['阴天', 'weather/overcast.svg'],
        ['雾霾', 'weather/smog.svg'],
        ['下雨', 'weather/rain.svg'],
        ['雷雨', 'weather/thunderstorm.svg'],
        ['下雪', 'weather/snow.svg'],
        ['有风', 'weather/wind.svg'],
    ];

    for (const [name, icon] of weatherList) {
        // 按天气名称去重，重复启动不会新增重复数据
        await Weather.findOrCreate({ where: { name }, defaults: { name, icon } });
    }
}

// 初始化管理员。生产环境首次启动必须通过环境变量提供新的初始密码。
async function seedUser() {
    const initialName = process.env.ADMIN_INITIAL_USER;
    const initialPassword = process.env.ADMIN_INITIAL_PASSWORD;
    let user = await User.findOne({ where: { name: initialName } });

    if (!user) {
        if (process.env.NODE_ENV === 'production' && initialPassword === '123456') {
            throw new Error('生产环境必须通过 ADMIN_INITIAL_PASSWORD 设置管理员初始密码');
        }
        // 只在首次创建管理员时计算 argon2 哈希，避免每次启动重复计算。
        user = await User.create({
            name: initialName,
            password: await Argon2.hashPassword(initialPassword),
            moment: isoMoment(),
        });
    }
}

// 前台匿名点赞同时使用聚合字段和点赞记录，兼容旧库时只补列和索引。
async function ensurePublicSchema() {
    const queryInterface = sequelize.getQueryInterface();
    const articleColumns = await queryInterface.describeTable('article');
    if (!articleColumns.likes) {
        await queryInterface.addColumn('article', 'likes', {
            type: DataTypes.INTEGER,
            allowNull: false,
            defaultValue: 0,
        });
    }

    // 按索引名称检查旧库，避免重复执行建索引操作。
    const praiseIndexes = await queryInterface.showIndex('praise');
    if (!praiseIndexes.some((index) => index.name === 'uq_praise_user_article')) {
        await queryInterface.addIndex('praise', ['user_id', 'article_id'], {
            unique: true,
            name: 'uq_praise_user_article',
        });
    }
}

// 数据库总初始化：连接、建表、初始化管理员和天气字典
async function initDatabase() {
    fs.mkdirSync(uploadDirectory, { recursive: true });
    await sequelize.authenticate();
    // [联调说明] 使用 sync 而非 alter，避免自动修改已有生产数据表结构。
    await sequelize.sync();
    await ensurePublicSchema();
    await seedUser();
    await seedWeather();
    console.log('Sequelize 数据库初始化完成');
}

module.exports = initDatabase;
