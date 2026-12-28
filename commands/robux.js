import { SlashCommandBuilder, MessageFlags } from 'discord.js';

const MIN_ROBUX = 100;
const MAX_ROBUX = 5000;

// Amounts shown by /robux list
const LIST_AMOUNTS = [100, 200, 300, 400, 500, 600, 700, 800, 900, 1000];

const METHODS = {
  payout: {
    label: 'Group Payout',
    phpPer100: 35,
    step: 50,
    requirement: 'You must be in the group for at least 14 days.',
    order: 'Open a ticket and send your Roblox username.'
  },
  gamepass: {
    label: 'Gamepass',
    phpPer100: 40,
    step: 100,
    requirement: 'You need a gamepass on your Roblox account.',
    order: 'Open a ticket and send your gamepass link.'
  }
};

const format = number => number.toLocaleString('en-US');
const price = (robux, m) => Math.ceil((robux * m.phpPer100) / 100);

// One boxed line: —  ` 100 rbx `  ·  ` ₱ 35 `
const row = (robux, m) =>
  `—  \` ${format(robux).padStart(5)} rbx \`   **·**   \` ₱ ${format(price(robux, m)).padEnd(3)} \``;

const gamepassPrice = robux => Math.ceil((robux * 10) / 7); // Roblox keeps 30%
const header = title => `୨୧  **${title}**`;

// One calculator block, stacked top to bottom
function block(title, m, robux) {
  const lines = [`**${title}**`, row(robux, m)];
  if (m === METHODS.gamepass) {
    lines.push(`♡  set gamepass to \` ${format(gamepassPrice(robux))} R$ \``);
  }
  return lines.join('\n');
}

// Price of a given R$ amount
function quote(title, m, robux) {
  if (robux % m.step !== 0) return `**${title}**\n♡  only in steps of ${m.step} R$`;
  return block(title, m, robux);
}

// Most R$ a peso budget can buy
function afford(title, m, php) {
  const steps = Math.floor((php * 100) / (m.phpPer100 * m.step));
  const robux = Math.min(steps * m.step, MAX_ROBUX);
  if (robux < MIN_ROBUX) return `**${title}**\n♡  minimum is ₱${price(MIN_ROBUX, m)}`;
  return block(title, m, robux);
}

async function calculate(interaction) {
  const robux = interaction.options.getInteger('robux');
  const php = interaction.options.getInteger('php');

  // Exactly one of the two must be filled in
  if ((robux === null) === (php === null)) {
    return interaction.reply({
      content: 'Fill in either **robux** or **php**, not both.',
      flags: MessageFlags.Ephemeral
    });
  }

  const show = (title, m) =>
    robux !== null ? quote(title, m, robux) : afford(title, m, php);

  const content = [
    header('R$ calculator'),
    robux !== null ? `for ${format(robux)} R$` : `for a ₱${format(php)} budget`,
    '',
    show('group payout', METHODS.payout),
    '',
    show('gamepass (30% covered)', METHODS.gamepass)
  ].join('\n');

  await interaction.reply({ content, flags: MessageFlags.Ephemeral });
}

// Shared layout for /robux list and /robux price
function shopMessage(method, amounts) {
  return [
    header(`robux · ${method.label.toLowerCase()}`),
    `₱${method.phpPer100} per 100 robux`,
    '',
    ...amounts.map(amount => row(amount, method)),
    '',
    `♡  ${method.requirement}`,
    `♡  ${method.order}`
  ].join('\n');
}

async function list(interaction) {
  const method = METHODS[interaction.options.getString('method')];
  await interaction.reply({ content: shopMessage(method, LIST_AMOUNTS) });
}

const methodOption = option =>
  option
    .setName('method')
    .setDescription('Choose how you want to receive the R$')
    .setRequired(true)
    .addChoices(
      ...Object.entries(METHODS).map(([value, m]) => ({ name: m.label, value }))
    );

export default {
  data: new SlashCommandBuilder()
    .setName('robux')
    .setDescription('Robux prices and calculator')
    .addSubcommand(sub => sub
      .setName('list')
      .setDescription('Show the Robux price list')
      .addStringOption(methodOption))
    .addSubcommand(sub => sub
      .setName('price')
      .setDescription('Check the price of Robux')
      .addStringOption(methodOption)
      .addIntegerOption(option =>
        option
          .setName('amount')
          .setDescription('100 to 5000 R$ (payout: steps of 50, gamepass: steps of 100)')
          .setMinValue(MIN_ROBUX)
          .setMaxValue(MAX_ROBUX)
          .setRequired(true)
      ))
    .addSubcommand(sub => sub
      .setName('calculator')
      .setDescription('R$ Calculator')
      .addIntegerOption(option =>
        option.setName('robux').setDescription('R$ you want (100 to 5000)')
          .setMinValue(MIN_ROBUX).setMaxValue(MAX_ROBUX))
      .addIntegerOption(option =>
        option.setName('php').setDescription('Or your budget in pesos')
          .setMinValue(1))),

  async execute(interaction) {
    const subcommand = interaction.options.getSubcommand();
    if (subcommand === 'calculator') return calculate(interaction);
    if (subcommand === 'list') return list(interaction);

    const amount = interaction.options.getInteger('amount');
    const method = METHODS[interaction.options.getString('method')];

    if (amount % method.step !== 0) {
      return interaction.reply({
        content: `${method.label} amounts go in steps of ${method.step}, starting at ${MIN_ROBUX} R$.`,
        flags: MessageFlags.Ephemeral
      });
    }

    let content = shopMessage(method, [amount]);
    if (method === METHODS.gamepass) {
      content += `\n♡  set gamepass to \` ${format(gamepassPrice(amount))} R$ \``;
    }

    await interaction.reply({ content });
  },
};
