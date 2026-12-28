import { SlashCommandBuilder, EmbedBuilder, MessageFlags } from 'discord.js';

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

// Price of a given R$ amount
function quote(robux, m) {
  if (robux % m.step !== 0) return `Only in steps of ${m.step} R$`;
  let text = `₱${format(price(robux, m))}`;
  if (m === METHODS.gamepass) {
    text += `\nSet gamepass to ${format(Math.ceil((robux * 10) / 7))} R$`;
  }
  return text;
}

// Most R$ a peso budget can buy
function afford(php, m) {
  const steps = Math.floor((php * 100) / (m.phpPer100 * m.step));
  const robux = Math.min(steps * m.step, MAX_ROBUX);
  if (robux < MIN_ROBUX) return `Minimum is ₱${price(MIN_ROBUX, m)}`;
  const text = `${format(robux)} R$ for ₱${format(price(robux, m))}`;
  return m === METHODS.gamepass
    ? `${text}\nSet gamepass to ${format(Math.ceil((robux * 10) / 7))} R$`
    : text;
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

  const show = m => (robux !== null ? quote(robux, m) : afford(php, m));

  const embed = new EmbedBuilder()
    .setColor(0x210f37)
    .setTitle('R$ Calculator')
    .setDescription(robux !== null ? `For ${format(robux)} R$` : `For a ₱${format(php)} budget`)
    .addFields(
      { name: 'Group Payout', value: show(METHODS.payout), inline: true },
      { name: 'Gamepass (30% covered)', value: show(METHODS.gamepass), inline: true }
    );

  await interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
}

async function list(interaction) {
  const method = METHODS[interaction.options.getString('method')];

  const embed = new EmbedBuilder()
    .setColor(0x210f37)
    .setTitle(`Robux Shop | ${method.label}`)
    .setDescription(LIST_AMOUNTS.map(amount => row(amount, method)).join('\n'));

  await interaction.reply({ embeds: [embed] });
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

    const embed = new EmbedBuilder()
      .setColor(0x210f37)
      .setTitle(`Robux Shop | ${method.label}`)
      .setDescription(row(amount, method))
      .addFields(
        { name: 'Requirement', value: method.requirement },
        { name: 'How to order', value: method.order }
      );

    if (method === METHODS.gamepass) {
      // Roblox keeps 30%, so the gamepass is priced higher for the buyer to get the full amount
      const gamepassPrice = Math.ceil((amount * 10) / 7);
      embed.addFields({
        name: 'Set your gamepass price to',
        value: `${format(gamepassPrice)} R$ (30% fee covered, you receive ${format(amount)} R$)`
      });
    }

    await interaction.reply({ embeds: [embed] });
  },
};
