import { Client, Events, GatewayIntentBits } from 'discord.js';
import robux from './commands/robux.js';

const token = process.env.DISCORD_TOKEN;
if (!token) throw new Error('DISCORD_TOKEN is not set');

const client = new Client({ intents: [GatewayIntentBits.Guilds] });

client.once(Events.ClientReady, async ready => {
  // create() adds or updates /robux only; other registered commands stay
  await ready.application.commands.create(robux.data.toJSON());
  console.log(`Logged in as ${ready.user.tag}`);
});

client.on(Events.InteractionCreate, async interaction => {
  if (!interaction.isChatInputCommand() || interaction.commandName !== robux.data.name) return;
  try {
    await robux.execute(interaction);
  } catch (error) {
    console.error(error);
  }
});

await client.login(token);
