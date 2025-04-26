const {
  Client,
  GatewayIntentBits,
  EmbedBuilder,
  StringSelectMenuBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  PermissionsBitField,
  messageLink,
  MessageFlags,
} = require("discord.js");

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
  ],
});

client.once("ready", () => {
  console.log(`Connecté en tant que ${client.user.tag}`);
});

// Stockage temporaire des tickets (à remplacer par une base de données dans un vrai projet)
const activeTickets = new Map();
const excludedChannels = new Set();
const activeGiveaways = new Map(); // Stockage des giveaways actifs

client.on("messageCreate", async (message) => {
  if (message.content.startsWith(`!clear`)) {
    if (!message.member.permissions.has("Administrator")) {
      const errorMsg = await message.reply(
        "Vous n'avez pas la permission d'utiliser cette commande.",
      );

      // Vérifiez si le message existe avant de le supprimer
      setTimeout(async () => {
        if (errorMsg && errorMsg.deletable) {
          await errorMsg.delete().catch(() => {});
        }
        if (message && message.deletable) {
          await message.delete().catch(() => {});
        }
      }, 10000); // Supprime après 10 secondes
      return;
    }

    const args = message.content.split(" ");

    if (args[1] === "serveur") {
      try {
        await message.delete();
        const channels = message.guild.channels.cache.filter(
          (channel) =>
            channel.type === ChannelType.GuildText &&
            channel.parent?.name.toLowerCase() !== "ticket" &&
            !excludedChannels.has(channel.id),
        );

        let totalMessagesDeleted = 0;

        for (const [, channel] of channels) {
          if (!channel.permissionsFor(client.user).has([
            PermissionsBitField.Flags.ViewChannel,
            PermissionsBitField.Flags.SendMessages,
            PermissionsBitField.Flags.ManageMessages,
          ])) {
            console.log(`❌ Permissions insuffisantes pour le salon ${channel.name}`);
            continue; // Ignore les salons où le bot n'a pas les permissions nécessaires
          }

          let lastMessageId = null;

          while (true) {
            const messages = await channel.messages.fetch({ limit: 100, before: lastMessageId });
            if (messages.size === 0) break;

            const messagesToDelete = messages.filter(
              (msg) => Date.now() - msg.createdTimestamp < 14 * 24 * 60 * 60 * 1000,
            );

            const oldMessages = messages.filter(
              (msg) => Date.now() - msg.createdTimestamp >= 14 * 24 * 60 * 60 * 1000,
            );

            // Supprimer les messages récents avec bulkDelete
            if (messagesToDelete.size > 0) {
              await channel.bulkDelete(messagesToDelete).catch(() => {});
              totalMessagesDeleted += messagesToDelete.size;
            }

            // Supprimer les anciens messages individuellement
            for (const [, oldMessage] of oldMessages) {
              await oldMessage.delete().catch(() => {});
              totalMessagesDeleted++;
            }

            lastMessageId = messages.last()?.id;
            if (messages.size < 100) break;
          }
        }

        // Envoyer un message de confirmation
        const confirmMessage = await message.channel.send(
          `${totalMessagesDeleted} messages ont été supprimés dans tous les salons.`,
        );
        setTimeout(() => confirmMessage.delete(), 5000);
      } catch (error) {
        console.error(error);
        const errorMessage = await message.channel.send(
          "Une erreur est survenue lors de la suppression des messages.",
        );
        setTimeout(() => errorMessage.delete(), 5000);
      }
      return;
    }

    if (args[1] === "all") {
      try {
        await message.delete();
        let messagesDeleted = 0;
        let lastMessageId = null;

        while (true) {
          const messages = await message.channel.messages.fetch({ limit: 100, before: lastMessageId });
          if (messages.size === 0) break;

          const messagesToDelete = messages.filter(
            (msg) => Date.now() - msg.createdTimestamp < 14 * 24 * 60 * 60 * 1000,
          );

          const oldMessages = messages.filter(
            (msg) => Date.now() - msg.createdTimestamp >= 14 * 24 * 60 * 60 * 1000,
          );

          // Supprimer les messages récents avec bulkDelete
          if (messagesToDelete.size > 0) {
            await message.channel.bulkDelete(messagesToDelete).catch(() => {});
            messagesDeleted += messagesToDelete.size;
          }

          // Supprimer les anciens messages individuellement
          for (const [, oldMessage] of oldMessages) {
            await oldMessage.delete().catch(() => {});
            messagesDeleted++;
          }

          lastMessageId = messages.last()?.id;
          if (messages.size < 100) break;
        }

        // Envoyer un message de confirmation
        const confirmMessage = await message.channel.send(
          `${messagesDeleted} messages ont été supprimés.`,
        );
        setTimeout(() => confirmMessage.delete(), 5000);
      } catch (error) {
        console.error(error);
        const errorMessage = await message.channel.send(
          "Une erreur est survenue lors de la suppression des messages.",
        );
        setTimeout(() => errorMessage.delete(), 5000);
      }
      return;
    }

    const amount = parseInt(args[1]);
    if (isNaN(amount) || amount <= 0) {
      const errorMsg = await message.reply(
        "Veuillez spécifier un nombre valide de messages à supprimer.",
      );
      setTimeout(() => errorMsg.delete(), 10000);
      setTimeout(() => message.delete(), 10000);
      return;
    }

    try {
      let messagesDeleted = 0;
      let lastMessageId = null;

      while (messagesDeleted < amount) {
        const remaining = amount - messagesDeleted;
        const fetchLimit = remaining > 100 ? 100 : remaining;

        const messages = await message.channel.messages.fetch({ limit: fetchLimit, before: lastMessageId });
        if (messages.size === 0) break;

        const messagesToDelete = messages.filter(
          (msg) => Date.now() - msg.createdTimestamp < 14 * 24 * 60 * 60 * 1000,
        );

        const oldMessages = messages.filter(
          (msg) => Date.now() - msg.createdTimestamp >= 14 * 24 * 60 * 60 * 1000,
        );

        // Supprimer les messages récents avec bulkDelete
        if (messagesToDelete.size > 0) {
          await message.channel.bulkDelete(messagesToDelete).catch(() => {});
          messagesDeleted += messagesToDelete.size;
        }

        // Supprimer les anciens messages individuellement
        for (const [, oldMessage] of oldMessages) {
          await oldMessage.delete().catch(() => {});
          messagesDeleted++;
        }

        lastMessageId = messages.last()?.id;
        if (messages.size < fetchLimit) break;
      }

      // Envoyer un message de confirmation
      const confirmMessage = await message.channel.send(
        `${messagesDeleted} messages ont été supprimés.`,
      );
      setTimeout(() => confirmMessage.delete(), 5000);
    } catch (error) {
      console.error("❌ Erreur lors de la suppression des messages :", error);
      const errorMessage = await message.channel.send(
        "Une erreur est survenue lors de la suppression des messages.",
      );
      setTimeout(() => errorMessage.delete(), 5000);
    }
  } else if (message.content.startsWith(`!ping`)) {
    await message.reply(`Pong!`);
  } else if (message.content.startsWith(`!test`)) {
    if (!message.member.permissions.has("Administrator")) {
      const errorMsg = await message.reply(
        "Vous n'avez pas la permission d'utiliser cette commande.",
      );
      setTimeout(() => errorMsg.delete(), 10000);
      setTimeout(() => message.delete(), 10000);
      return;
    }
    let targetUser;
    const args = message.content.split(" ");
    let amount;

    if (message.mentions.users.size > 0) {
      targetUser = message.mentions.users.first();
      amount = parseInt(args[args.length - 1]);
    } else {
      amount = parseInt(args[1]);
    }

    if (isNaN(amount) || amount <= 0) {
      const errorMsg = await message.reply(
        "Veuillez spécifier un nombre valide de messages à envoyer.",
      );
      setTimeout(() => errorMsg.delete(), 10000);
      setTimeout(() => message.delete(), 10000);
      return;
    }

    const messages = [
      "Bonjour tout le monde !",
      "Comment ça va ?",
      "Belle journée aujourd'hui",
      "Discord c'est super",
      "J'aime les robots",
      "Testing testing 123",
      "Message aléatoire",
      "Salut les amis",
      "Encore un message",
      "Dernier message",
    ];

    for (let i = 0; i < amount; i++) {
      const randomMessage =
        messages[Math.floor(Math.random() * messages.length)];
      if (targetUser) {
        await message.channel.send(`${targetUser}`);
      } else {
        await message.channel.send(randomMessage);
      }
    }
  } else if (message.content.startsWith(`!alert`)) {
    if (!message.member.permissions.has("Administrator")) {
      const errorMsg = await message.reply(
        "Vous n'avez pas la permission d'utiliser cette commande.",
      );
      setTimeout(() => errorMsg.delete(), 10000);
      setTimeout(() => message.delete(), 10000);
      return;
    }

    const args = message.content.split(" ");
    if (args[1] === "supp") {
      // Réactiver les salons
      const channels = message.guild.channels.cache;
      for (const [, channel] of channels) {
        if (channel.type === ChannelType.GuildText) {
          await channel.permissionOverwrites.edit(message.guild.roles.everyone, {
            SendMessages: true,
          });
          const alertMsg = await channel.send("Activation Des Salons 🔧");
          setTimeout(() => alertMsg.delete(), 300000); // Suppression après 5 minutes
        }
      }
      return;
    }

    // Désactiver les salons
    const minutes = parseInt(args[1]);
    if (isNaN(minutes) || minutes <= 0) {
      const errorMsg = await message.reply(
        "Veuillez spécifier un nombre valide de minutes.",
      );
      setTimeout(() => errorMsg.delete(), 10000);
      setTimeout(() => message.delete(), 10000);
      return;
    }

    const channels = message.guild.channels.cache;
    for (const [, channel] of channels) {
      if (channel.type === ChannelType.GuildText) {
        await channel.permissionOverwrites.edit(message.guild.roles.everyone, {
          SendMessages: false,
        });
        const alertMsg = await channel.send("Desactivation des Salons 🔧");
        setTimeout(() => alertMsg.delete(), 300000); // Suppression après 5 minutes
      }
    }

    // Réactiver automatiquement après le délai
    setTimeout(async () => {
      for (const [, channel] of channels) {
        if (channel.type === ChannelType.GuildText) {
          await channel.permissionOverwrites.edit(message.guild.roles.everyone, {
            SendMessages: true,
          });
          const alertMsg = await channel.send("Activation Des Salons 🔧");
          setTimeout(() => alertMsg.delete(), 300000);
        }
      }
    }, minutes * 60000);
  } else if (message.content.startsWith(`!annonce`)) {
    if (!message.member.permissions.has("Administrator")) {
      const errorMsg = await message.reply(
        "Vous n'avez pas la permission d'utiliser cette commande.",
      );
      setTimeout(() => errorMsg.delete(), 10000);
      setTimeout(() => message.delete(), 10000);
      return;
    }
    const args = message.content.split(" ");
    const channelMention = message.mentions.channels.first();
    if (!channelMention) {
      const errorMsg = await message.reply(
        "Veuillez mentionner un canal (#canal).",
      );
      setTimeout(() => errorMsg.delete(), 10000);
      setTimeout(() => message.delete(), 10000);
      return;
    }
    // Récupérer tout le texte sauf les premiers éléments
    const text = args.slice(2).join(" ");
    if (!text) {
      const errorMsg = await message.reply(
        "Veuillez entrer un message à annoncer.",
      );
      setTimeout(() => errorMsg.delete(), 10000);
      setTimeout(() => message.delete(), 10000);
      return;
    }
    if (!channelMention.permissionsFor(client.user).has([
      PermissionsBitField.Flags.ViewChannel,
      PermissionsBitField.Flags.SendMessages,
      PermissionsBitField.Flags.ManageMessages,
      PermissionsBitField.Flags.AddReactions,
    ])) {
      const errorMsg = await message.reply(
        "Le bot n'a pas les permissions nécessaires dans ce salon.",
      );
      setTimeout(() => errorMsg.delete(), 10000);
      setTimeout(() => message.delete(), 10000);
      return;
    }
    // Création de l'embed
    const announcementEmbed = new EmbedBuilder()
      .setDescription(text)
      .setColor("#9A2BB9")
      .setFooter({ text: "Cordialement",  iconURL: "https://cdn.discordapp.com/emojis/1363243178186117313.png" });
    await channelMention.send({ embeds: [announcementEmbed] });
    await message.delete();
  } else if (message.content.startsWith(`!help`)) {
    const pages = [
      {
        title: "📋 Commandes Utilitaires | Page 1/4",
        fields: [
          {
            name: "🏓 |  !ping",
            value: "Vérifie si le bot est en ligne",
          },
          {
            name: "🤖 |  !test @utilisateur / <nombre>",
            value: "Envoie des messages de test\n*Admin uniquement*",
          },
          {
            name: "🔄 |  +rename <nouveau nom>",
            value: "Renomme un ticket existant\n*Admin uniquement*",
          },
          {
            name: "❓ |  !help",
            value: "Affiche ce panneau d'aide",
          },
        ],
      },
      {
        title: "📋 Commandes Tickets | Page 2/4",
        fields: [
          {
            name: "🎫 |  !Config-ticket",
            value: "Configure le système de tickets\n*Admin uniquement*",
          },
        ],
      },
      {
        title: "📋 Commandes Giveaway | Page 3/4",
        fields: [
          {
            name: "🎉 | !new giveaway <heures> <gagnants> #<canal> <description>",
            value: "Crée un nouveau giveaway\n*Admin uniquement*",
          },
          {
            name: "⏹️ | !giveaway end <message_id>",
            value: "Termine un giveaway immédiatement\n*Admin uniquement*",
          },
          {
            name: "🔄 | !regive <message_id>",
            value: "Choisit un nouveau gagnant pour un giveaway\n*Admin uniquement*",
          },
        ],
      },
      {
        title: "📋 Commandes Modération | Page 4/4",
        fields: [
          {
            name: "🗑️ |  !clear <nombre/all/serveur>",
            value:
              "Supprime le nombre spécifié de messages, tous les messages du salon, ou tous les messages du serveur (sauf tickets)\n*Admin uniquement*",
          },
          {
            name: "🔒 |  !alert <minutes>",
            value:
              "Désactive tous les salons pendant X minutes\n*Admin uniquement*",
          },
          {
            name: "🔓 |  !alert supp",
            value: "Réactive tous les salons\n*Admin uniquement*",
          },
          {
            name: "📢 |  !annonce  #<canal> <texte>",
            value:
              "Envoie une annonce dans le canal spécifié\n*Admin uniquement*",
          },
          {
            name: "🔒 |  !config clear serveur #<canal>",
            value:
              "Protège/Déprotège un salon du !clear serveur\n*Admin uniquement*",
          },
          {
            name: "👥 |  !add role all",
            value:
              "Attribue le rôle 'Membre' à tous les membres du serveur\n*Admin uniquement*",
          },
          {
            name: "👤 |  !role customer @utilisateur",
            value:
              "Attribue le rôle 'Customer' à un utilisateur mentionné\n*Admin uniquement*",
          },
          {
            name: "⭐ |  !config note",
            value:
              "Configure le système de notation\n*Admin uniquement*",
          },
        ],
      },
    ];
    let currentPage = 0;
    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId("previous_page")
        .setLabel("◀️")
        .setStyle(ButtonStyle.Primary),
      new ButtonBuilder()
        .setCustomId("next_page")
        .setLabel("▶️")
        .setStyle(ButtonStyle.Primary),
    );

    const helpEmbed = new EmbedBuilder()
      .setTitle(pages[currentPage].title)
      .setColor("#9A2BB9")
      .setDescription("Liste de toutes les commandes disponibles")
      .addFields(pages[currentPage].fields)
      .setTimestamp()
      .setFooter({
        text: "Goofy Shop - Panel d'aide",
        iconURL: "https://cdn.discordapp.com/emojis/1363243178186117313.png",
      });

    const helpMessage = await message.channel.send({
      embeds: [helpEmbed],
      components: [row],
    });

    const collector = helpMessage.createMessageComponentCollector({
      time: 60000,
    });

    collector.on("collect", async (i) => {
      if (i.user.id !== message.author.id) {
        await i.reply({
          content: "Vous ne pouvez pas utiliser ces boutons.",
          flags: MessageFlags.Ephemeral,
        });
        return;
      }

      if (i.customId === "previous_page") {
        currentPage = currentPage > 0 ? currentPage - 1 : pages.length - 1;
      } else if (i.customId === "next_page") {
        currentPage = currentPage < pages.length - 1 ? currentPage + 1 : 0;
      }

      const newEmbed = new EmbedBuilder()
        .setTitle(pages[currentPage].title)
        .setColor("#9A2BB9")
        .setDescription("Liste de toutes les commandes disponibles")
        .addFields(pages[currentPage].fields)
        .setTimestamp()
        .setFooter({ text: "Goofy Shop - Panel d'aide" });

      await i.update({
        embeds: [newEmbed],
        components: [row],
      });
    });

    collector.on("end", async () => {
      row.components.forEach((button) => button.setDisabled(true));
      await helpMessage.edit({
        components: [row],
      });
    });
  } else if (message.content.startsWith(`!config clear serveur`)) {
    if (!message.member.permissions.has("Administrator")) {
      const errorMsg = await message.reply(
        "Vous n'avez pas la permission d'utiliser cette commande.",
      );
      setTimeout(() => errorMsg.delete(), 10000);
      setTimeout(() => message.delete(), 10000);
      return;
    }

    const mentionedChannel = message.mentions.channels.first();
    if (!mentionedChannel) {
      const errorMsg = await message.reply(
        "Veuillez mentionner un canal (#canal).",
      );
      setTimeout(() => errorMsg.delete(), 10000);
      setTimeout(() => message.delete(), 10000);
      return;
    }

    if (excludedChannels.has(mentionedChannel.id)) {
      excludedChannels.delete(mentionedChannel.id);
      await message.channel.send(
        `Le salon ${mentionedChannel} n'est plus protégé du !clear serveur.`,
      );
    } else {
      excludedChannels.add(mentionedChannel.id);
      await message.channel.send(
        `Le salon ${mentionedChannel} est maintenant protégé du !clear serveur.`,
      );
    }
    await message.delete();
  } else if (message.content.startsWith("!Config-ticket")) {
    if (!message.member.permissions.has(PermissionsBitField.Flags.Administrator)) {
      return message.reply("Vous n'avez pas la permission d'utiliser cette commande.");
    }

    // Créer le menu déroulant pour les tickets
    const ticketMenu = new StringSelectMenuBuilder()
      .setCustomId("ticket_menu")
      .setPlaceholder("Sélectionnez une option pour ouvrir un ticket")
      .addOptions(
        {
          label: "Support",
          description: "Ouvrir un ticket pour une assistance générale",
          value: "support",
          emoji: "<:support:1364687672148365412>",
        },
        {
          label: "Achat",
          description: "Ouvrir un ticket pour faire un achat",
          value: "achat",
          emoji: "<:achat:1364678622706929725>",
        },
        {
          label: "Autre",
          description: "Ouvrir un ticket pour une autre raison",
          value: "autre",
          emoji: "<:achat:1364883918217674804>",
        },
      );

    const row = new ActionRowBuilder().addComponents(ticketMenu);

    // Créer l'embed pour le menu des tickets
    const ticketEmbed = new EmbedBuilder()
      .setColor("#9A2BB9")
      .setTitle("Ticket | Goofy Shop 📩")
      .setDescription("Sélectionnez une option pour ouvrir un ticket");

    // Envoyer le menu dans le canal
    await message.channel.send({
      embeds: [ticketEmbed],
      components: [row],
    });
    // Supprimer le message de commande
    await message.delete();
  } else if (message.content.startsWith("+rename")) {
    // Vérifier si le salon est un ticket
    if (!message.channel.name.startsWith("ticket｜")) {
      return message.reply("Cette commande est uniquement disponible dans les salons de tickets.");
    }

    // Vérifier si l'utilisateur a les permissions nécessaires
    if (!message.member.permissions.has(PermissionsBitField.Flags.ManageChannels)) {
      return message.reply("Vous n'avez pas la permission de renommer ce ticket.");
    }

    // Extraire le nouveau nom du ticket
    const args = message.content.split(" ");
    const newName = args.slice(1).join(" ").replace(/"/g, "").trim();

    if (!newName) {
      return message.reply("Veuillez spécifier un nouveau nom pour le ticket. Exemple : `+rename \"nouveau nom\"`");
    }

    // Déterminer l'emoji du ticket en fonction de l'ancien nom
    const ticketEmoji = message.channel.name.includes("❓")
      ? "❓"
      : message.channel.name.includes("💲")
      ? "💲"
      : "🔧";

    // Renommer le salon
    try {
      const channel = await message.guild.channels.fetch(message.channel.id); // Récupérer le salon si non en cache
      await channel.setName(`ticket｜${ticketEmoji}｜${newName}`);
      await message.reply(`Le ticket a été renommé en : \`ticket｜${ticketEmoji}｜${newName}\``);
    } catch (error) {
      console.error("Erreur lors du renommage du ticket :", error);
      await message.reply("Une erreur est survenue lors du renommage du ticket.");
    }
  } else if (message.content.startsWith("!Acces ticket")) {
    if (!message.member.permissions.has(PermissionsBitField.Flags.Administrator)) {
      return message.reply("Vous n'avez pas la permission d'utiliser cette commande.");
    }

    const mentionedUser = message.mentions.members.first();
    if (!mentionedUser) {
      return message.reply("Veuillez mentionner un utilisateur valide.");
    }

    // Vérifier si le rôle "Acces ticket" existe, sinon le créer
    let accessRole = message.guild.roles.cache.find((role) => role.name === "Acces ticket");
    if (!accessRole) {
      accessRole = await message.guild.roles.create({
        name: "Acces ticket",
        color: "#9A2BB9",
        permissions: [],
      });
    }

    // Ajouter le rôle à l'utilisateur mentionné
    await mentionedUser.roles.add(accessRole);

    // Donner les permissions pour tous les tickets
    const ticketChannels = message.guild.channels.cache.filter(
      (channel) => channel.parent?.name.toLowerCase() === "ticket"
    );

    for (const [, channel] of ticketChannels) {
      await channel.permissionOverwrites.edit(accessRole.id, {
        ViewChannel: true,
        SendMessages: true,
      });
    }

    return message.reply(`${mentionedUser} a maintenant accès à tous les tickets.`);
  } else if (message.content.startsWith("!add role all")) {
    if (!message.member.permissions.has(PermissionsBitField.Flags.Administrator)) {
      return message.reply("❌ Vous n'avez pas la permission d'utiliser cette commande.");
    }

    const roleId = "1364896103727763501"; // ID du rôle "Membre"
    const role = message.guild.roles.cache.get(roleId);

    if (!role) {
      return message.reply(`❌ Le rôle avec l'ID ${roleId} est introuvable.`);
    }

    try {
      // Récupérer les membres par lots pour éviter les timeouts
      let count = 0;
      const members = await message.guild.members.list({ limit: 1000 });

      for (const member of members.values()) {
        if (!member.roles.cache.has(roleId) && !member.user.bot) {
          await member.roles.add(role).catch((error) => {
            console.error(`Erreur lors de l'attribution du rôle à ${member.user.tag} :`, error);
          });
          count++;
        }
      }

      message.reply(`✅ ${count} membres ont reçu le rôle "Membre".`);
    } catch (error) {
      console.error("❌ Erreur lors de l'attribution du rôle à tous les membres :", error);
      message.reply("❌ Une erreur est survenue lors de l'attribution du rôle.");
    }
  } else if (message.content.startsWith("!role customer")) {
    if (!message.member.permissions.has(PermissionsBitField.Flags.Administrator)) {
      return message.reply("❌ Vous n'avez pas la permission d'utiliser cette commande.");
    }

    const mentionedUser = message.mentions.members.first();
    if (!mentionedUser) {
      return message.reply("❌ Veuillez mentionner un utilisateur valide.");
    }

    const roleId = "1365075334281564270"; // ID du rôle "Customer"
    const role = message.guild.roles.cache.get(roleId);

    if (!role) {
      return message.reply(`❌ Le rôle avec l'ID ${roleId} est introuvable.`);
    }

    try {
      await mentionedUser.roles.add(role);
      return message.reply(`✅ Le rôle "Customer" a été attribué à ${mentionedUser}.`);
    } catch (error) {
      console.error(`❌ Erreur lors de l'attribution du rôle à ${mentionedUser.user.tag} :`, error);
      return message.reply("❌ Une erreur est survenue lors de l'attribution du rôle.");
    }
  } else if (message.content.startsWith("!config note")) {
    if (!message.member.permissions.has(PermissionsBitField.Flags.Administrator)) {
      return message.reply("❌ Vous n'avez pas la permission d'utiliser cette commande.");
    }

    // Création du menu déroulant
    const noteMenu = new StringSelectMenuBuilder()
      .setCustomId("note_menu")
      .setPlaceholder("Donnez une note")
      .addOptions(
        { label: "⭐", description: "1 étoile", value: "1" },
        { label: "⭐⭐", description: "2 étoiles", value: "2" },
        { label: "⭐⭐⭐", description: "3 étoiles", value: "3" },
        { label: "⭐⭐⭐⭐", description: "4 étoiles", value: "4" },
        { label: "⭐⭐⭐⭐⭐", description: "5 étoiles", value: "5" }
      );

    const row = new ActionRowBuilder().addComponents(noteMenu);

    // Création de l'embed
    const noteEmbed = new EmbedBuilder()
      .setColor("#FFD700")
      .setTitle("Système de notation")
      .setDescription("Veuillez sélectionner une note dans le menu déroulant ci-dessous.");

    // Envoi du menu dans le canal
    await message.channel.send({
      embeds: [noteEmbed],
      components: [row],
    });

    // Suppression du message de commande
    await message.delete();
  } else if (message.content.startsWith(`!message`)) {
    if (!message.member.permissions.has(PermissionsBitField.Flags.Administrator)) {
      const errorMsg = await message.reply(
        "❌ Vous n'avez pas la permission d'utiliser cette commande.",
      );
      setTimeout(() => errorMsg.delete(), 10000);
      setTimeout(() => message.delete(), 10000);
      return;
    }

    const args = message.content.split(" ");
    const channelMention = message.mentions.channels.first();
    const text = args.slice(2).join(" ");

    if (!channelMention) {
      const errorMsg = await message.reply(
        "❌ Veuillez mentionner un salon valide (#salon).",
      );
      setTimeout(() => errorMsg.delete(), 10000);
      setTimeout(() => message.delete(), 10000);
      return;
    }

    if (!text) {
      const errorMsg = await message.reply(
        "❌ Veuillez fournir un message à envoyer.",
      );
      setTimeout(() => errorMsg.delete(), 10000);
      setTimeout(() => message.delete(), 10000);
      return;
    }

    if (!channelMention.permissionsFor(client.user).has([
      PermissionsBitField.Flags.ViewChannel,
      PermissionsBitField.Flags.SendMessages,
    ])) {
      const errorMsg = await message.reply(
        "❌ Le bot n'a pas les permissions nécessaires pour envoyer un message dans ce salon.",
      );
      setTimeout(() => errorMsg.delete(), 10000);
      setTimeout(() => message.delete(), 10000);
      return;
    }

    try {
      await channelMention.send(text);
      await message.reply(`✅ Message envoyé dans ${channelMention}.`);
      setTimeout(() => message.delete(), 5000);
    } catch (error) {
      console.error("❌ Erreur lors de l'envoi du message :", error);
      const errorMsg = await message.reply(
        "❌ Une erreur est survenue lors de l'envoi du message.",
      );
      setTimeout(() => errorMsg.delete(), 10000);
    }
  }

  // Variable pour stocker l'intervalle
  let autoPingInterval = null;

  if (message.content.startsWith(`!auto`)) {
    if (!message.member.permissions.has(PermissionsBitField.Flags.Administrator)) {
      const errorMsg = await message.reply(
        "❌ Vous n'avez pas la permission d'utiliser cette commande.",
      );
      setTimeout(() => errorMsg.delete(), 10000);
      setTimeout(() => message.delete(), 10000);
      return;
    }

    const args = message.content.split(" ");
    const action = args[1];

    if (action === "on") {
      if (autoPingInterval) {
        return message.reply("✅ L'envoi automatique est déjà activé.");
      }

      const channel = message.guild.channels.cache.get("1365819632270704660");
      if (!channel) {
        return message.reply("❌ Le salon spécifié est introuvable.");
      }

      if (!channel.permissionsFor(client.user).has([
        PermissionsBitField.Flags.ViewChannel,
        PermissionsBitField.Flags.SendMessages,
      ])) {
        return message.reply(
          "❌ Le bot n'a pas les permissions nécessaires pour envoyer des messages dans ce salon.",
        );
      }

      autoPingInterval = setInterval(async () => {
        try {
          await channel.send("gp!ping");
        } catch (error) {
          console.error("❌ Erreur lors de l'envoi du message automatique :", error);
        }
      }, 10000); // Envoie toutes les 10 secondes

      return message.reply("✅ L'envoi automatique de `gp!ping` a été activé.");
    } else if (action === "off") {
      if (!autoPingInterval) {
        return message.reply("❌ L'envoi automatique n'est pas activé.");
      }

      clearInterval(autoPingInterval);
      autoPingInterval = null;

      return message.reply("✅ L'envoi automatique de `gp!ping` a été désactivé.");
    } else {
      return message.reply("❌ Utilisation invalide. Utilisez `!auto on` ou `!auto off`.");
    }
  }
});

// Fonction pour créer un giveaway
async function createGiveaway(message, args) {
  try {
    // Extraction des arguments
    const minutes = parseInt(args[1]);
    const winnersCount = parseInt(args[2]);
    const channel = message.mentions.channels.first();
    const description = args.slice(4).join(" ");

    // Validation des arguments
    if (!minutes || isNaN(minutes) || minutes <= 0) {
      return message.reply(
        "❌ Veuillez spécifier un **nombre valide de minutes** pour la durée du giveaway.\n\n**Format attendu :** `!new giveaway <minutes> <gagnants> #<canal> <description>`"
      );
    }

    if (!winnersCount || isNaN(winnersCount) || winnersCount <= 0) {
      return message.reply(
        "❌ Veuillez spécifier un **nombre valide de gagnants**.\n\n**Format attendu :** `!new giveaway <minutes> <gagnants> #<canal> <description>`"
      );
    }

    if (!channel) {
      return message.reply(
        "❌ Veuillez mentionner un **canal valide** (#canal).\n\n**Format attendu :** `!new giveaway <minutes> <gagnants> #<canal> <description>`"
      );
    }

    if (!description || description.trim().length === 0) {
      return message.reply(
        "❌ Veuillez fournir une **description valide** pour le giveaway.\n\n**Format attendu :** `!new giveaway <minutes> <gagnants> #<canal> <description>`"
      );
    }

    // Calcul de l'heure de fin
    const endDate = new Date(Date.now() + minutes * 60000);
    const endTimestamp = Math.floor(endDate.getTime() / 1000);

    // Création de l'embed pour le giveaway
    const giveawayEmbed = new EmbedBuilder()
      .setTitle(`🎉 **${description}** 🎉`)
      .setDescription(
        `• **Gagnants**: ${winnersCount}\n• **Se termine**: <t:${endTimestamp}:R> (<t:${endTimestamp}:F>)\n• **Organisé par**: ${message.author}\n\n• Réagissez avec 🎉 pour participer !`
      )
      .setColor("#9A2BB9")
      .setFooter({
        text: `Goofy Bot • ${new Date().toLocaleString("fr-FR", {
          timeZone: "Europe/Paris",
        })}`,
      });

    // Envoi du message du giveaway
    const giveawayMsg = await channel.send({
      embeds: [giveawayEmbed],
    });

    // Ajout de la réaction 🎉
    await giveawayMsg.react("🎉");

    // Enregistrement du giveaway dans la liste active
    activeGiveaways.set(giveawayMsg.id, {
      endTime: Date.now() + minutes * 60000,
      winners: winnersCount,
      participants: new Set(),
      ended: false,
    });

    // Planification de la fin du giveaway
    setTimeout(() => {
      endGiveaway(giveawayMsg.id, channel);
    }, minutes * 60000);

    // Suppression du message de commande
    await message.delete();
  } catch (error) {
    console.error("Erreur lors de la création du giveaway :", error);
    await message.reply("❌ Une erreur est survenue lors de la création du giveaway.");
  }
}

// Fonction pour terminer un giveaway
async function endGiveaway(messageId, channel) {
  const giveaway = activeGiveaways.get(messageId);
  if (!giveaway) {
    console.log(`Aucun giveaway trouvé pour le message ID : ${messageId}`);
    return;
  }

  if (giveaway.ended) {
    console.log(`Le giveaway pour le message ID : ${messageId} est déjà terminé.`);
    return;
  }

  giveaway.ended = true;

  const participants = Array.from(giveaway.participants);
  if (participants.length === 0) {
    const noParticipantsEmbed = new EmbedBuilder()
      .setTitle("🎉 Giveaway Terminé 🎉")
      .setDescription("Aucun gagnant - pas assez de participants.")
      .setColor("#9A2BB9")
      .setTimestamp();

    await channel.send({ embeds: [noParticipantsEmbed] });
    activeGiveaways.delete(messageId);
    return;
  }

  const winners = [];
  while (winners.length < giveaway.winners && participants.length > 0) {
    const randomIndex = Math.floor(Math.random() * participants.length);
    winners.push(participants.splice(randomIndex, 1)[0]);
  }

  const winnerEmbed = new EmbedBuilder()
    .setTitle("🎉 Giveaway Terminé 🎉")
    .setDescription(
      `Félicitations à ${winners.map((w) => `<@${w}>`).join(", ")} ! 🎉`
    )
    .setColor("#9A2BB9")
    .setTimestamp();

  await channel.send({ embeds: [winnerEmbed] });
  activeGiveaways.delete(messageId);
}

// Gestion des réactions pour ajouter ou retirer des participants
client.on("messageReactionAdd", async (reaction, user) => {
  if (reaction.emoji.name === "🎉" && !user.bot) {
    const giveaway = activeGiveaways.get(reaction.message.id);
    if (giveaway && !giveaway.ended) {
      giveaway.participants.add(user.id);
    }
  }
});

client.on("messageReactionRemove", async (reaction, user) => {
  if (reaction.emoji.name === "🎉" && !user.bot) {
    const giveaway = activeGiveaways.get(reaction.message.id);
    if (giveaway && !giveaway.ended) {
      giveaway.participants.delete(user.id);
    }
  }
});

// Commandes pour gérer les giveaways
client.on("messageCreate", async (message) => {
  if (message.content.startsWith("!new giveaway")) {
    const args = message.content.split(/ +/);
    await createGiveaway(message, args);
  } else if (message.content.startsWith("!giveaway end")) {
    const args = message.content.split(/ +/);
    const messageId = args[2];
    await endGiveaway(messageId, message.channel);
  }
});

client.on("interactionCreate", async (interaction) => {
  if (!interaction.isButton()) return;

  if (interaction.customId === "close_ticket") {
    const ticketChannel = interaction.channel;

    if (!ticketChannel) return;

    const accessRole = interaction.guild.roles.cache.find((role) => role.name === "Acces ticket");
    const isAccessUser = interaction.member.roles.cache.has(accessRole?.id);

    // Si l'utilisateur a le rôle "Acces ticket"
    if (isAccessUser) {
      // Retirer l'accès au ticket pour l'utilisateur et le client
      await ticketChannel.permissionOverwrites.edit(interaction.user.id, {
        ViewChannel: false,
      });

      const clientId = activeTickets.get(ticketChannel.id);
      if (clientId) {
        await ticketChannel.permissionOverwrites.edit(clientId, {
          ViewChannel: false,
        });
      }

      await interaction.reply({
        content: "Vous avez fermé ce ticket.",
        ephemeral: true,
      });

      // Envoyer un message aux administrateurs
      const adminButtons = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId("confirm_close")
          .setLabel("Confirmer")
          .setStyle(ButtonStyle.Danger),
        new ButtonBuilder()
          .setCustomId("reopen_ticket")
          .setLabel("Rouvrir")
          .setStyle(ButtonStyle.Success),
      );

      await ticketChannel.send({
        content: `${interaction.user.tag} a fermé le ticket. Que souhaitez-vous faire ?`,
        components: [adminButtons],
      });

      return;
    }

    // Si l'utilisateur est un client normal
    await ticketChannel.permissionOverwrites.edit(interaction.user.id, {
      ViewChannel: false,
    });

    activeTickets.set(ticketChannel.id, interaction.user.id);

    const adminButtons = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId("confirm_close")
        .setLabel("Confirmer")
        .setStyle(ButtonStyle.Danger),
      new ButtonBuilder()
        .setCustomId("reopen_ticket")
        .setLabel("Rouvrir")
        .setStyle(ButtonStyle.Success),
    );

    await ticketChannel.send({
      content: `${interaction.user.tag} a fermé le ticket. Que souhaitez-vous faire ?`,
      components: [adminButtons],
    });

    await interaction.reply({
      content: "Vous avez fermé le ticket. Un administrateur décidera de la suite.",
      ephemeral: true,
    });
    return;
  }

  if (interaction.customId === "confirm_close") {
    if (!interaction.member.permissions.has(PermissionsBitField.Flags.Administrator)) {
      return interaction.reply({
        content: "Vous n'avez pas la permission de confirmer la fermeture de ce ticket.",
        ephemeral: true,
      });
    }

    const ticketChannel = interaction.channel;

    if (!ticketChannel) return;

    await interaction.reply({
      content: "Le ticket sera supprimé dans 5 secondes.",
      ephemeral: true,
    });

    setTimeout(async () => {
      try {
        activeTickets.delete(ticketChannel.id); // Supprimer le ticket de la Map
        await ticketChannel.delete();
      } catch (error) {
        console.error("Erreur lors de la suppression du salon :", error);
      }
    }, 5000);
    return;
  }

  if (interaction.customId === "reopen_ticket") {
    if (!interaction.member.permissions.has(PermissionsBitField.Flags.Administrator)) {
      return interaction.reply({
        content: "Vous n'avez pas la permission de rouvrir ce ticket.",
        ephemeral: true,
      });
    }

    const ticketChannel = interaction.channel;

    if (!ticketChannel) return;

    // Récupérer l'ID de l'utilisateur associé au ticket
    const userId = activeTickets.get(ticketChannel.id);

    if (!userId) {
      return interaction.reply({
        content: "Impossible de trouver l'utilisateur associé à ce ticket.",
        ephemeral: true,
      });
    }

    const user = await interaction.guild.members.fetch(userId).catch(() => null);

    if (user) {
      await ticketChannel.permissionOverwrites.edit(user.id, {
        ViewChannel: true,
        SendMessages: true,
      });

      await interaction.reply({
        content: `Le ticket a été rouvert et ${user} a retrouvé l'accès.`,
        ephemeral: true,
      });

      await ticketChannel.send(`${user} a retrouvé l'accès au ticket.`);
    } else {
      await interaction.reply({
        content: "Impossible de rouvrir le ticket. L'utilisateur n'a pas été trouvé.",
        ephemeral: true,
      });
    }
    return;
  }
});

client.on("interactionCreate", async (interaction) => {
  if (!interaction.isStringSelectMenu()) return;

  if (interaction.customId === "ticket_menu") {
    try {
      // Définir une réponse différée pour éviter l'expiration de l'interaction
      await interaction.deferReply({ ephemeral: true });

      const ticketType = interaction.values[0];

      // Vérifier si l'utilisateur a déjà un ticket actif
      const userTickets = Array.from(
        interaction.guild.channels.cache.values(),
      ).filter(
        (channel) =>
          channel.name.includes(interaction.user.username) &&
          channel.parent?.name.toLowerCase() === "ticket",
      );

      if (userTickets.length > 0) {
        await interaction.editReply({
          content: "Vous avez déjà un ticket ouvert !",
        });
        return;
      }

      // Trouver ou créer la catégorie ticket
      let category = interaction.guild.channels.cache.find(
        (c) =>
          c.name.toLowerCase() === "ticket" &&
          c.type === ChannelType.GuildCategory,
      );

      if (!category) {
        category = await interaction.guild.channels.create({
          name: "Ticket",
          type: ChannelType.GuildCategory,
        });
      }

      // Définir l'emoji en fonction du type de ticket
      let ticketEmoji = "";
      switch (ticketType) {
        case "support":
          ticketEmoji = "❓";
          break;
        case "achat":
          ticketEmoji = "💲";
          break;
        case "autre":
          ticketEmoji = "🔧";
          break;
      }

      // Créer le salon de ticket
      const channel = await interaction.guild.channels.create({
        name: `Ticket｜${ticketEmoji}｜${interaction.user.username}`,
        type: ChannelType.GuildText,
        parent: category.id,
        permissionOverwrites: [
          {
            id: interaction.guild.id,
            deny: [PermissionsBitField.Flags.ViewChannel],
          },
          {
            id: interaction.user.id,
            allow: [
              PermissionsBitField.Flags.ViewChannel,
              PermissionsBitField.Flags.SendMessages,
            ],
          },
          {
            id: client.user.id,
            allow: [
              PermissionsBitField.Flags.ViewChannel,
              PermissionsBitField.Flags.SendMessages,
            ],
          },
        ],
      });

      // Enregistrer le ticket
      activeTickets.set(channel.id, interaction.user.id);

      // Créer l'embed de bienvenue
      const welcomeEmbed = new EmbedBuilder()
        .setTitle(`Ticket ${ticketType.toUpperCase()}`)
        .setDescription(
          `Bienvenue ${interaction.user.toString()}\nUn membre du staff va vous répondre dans les plus brefs délais.\nPour fermer le ticket, cliquez sur 🔒`,
        )
        .setColor("#9A2BB9")
        .setTimestamp();

      const closeButton = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId("close_ticket")
          .setLabel("Fermer le ticket")
          .setStyle(ButtonStyle.Danger)
          .setEmoji("🔒"),
      );
      const components = [closeButton];

      await channel.send({ embeds: [welcomeEmbed], components: components });

      // Répondre à l'interaction
      await interaction.editReply({
        content: `Votre ticket a été créé : ${channel}`,
      });
    } catch (error) {
      console.error("Erreur lors de la création du ticket :", error);
      if (!interaction.replied && !interaction.deferred) {
        await interaction.reply({
          content: "Une erreur est survenue lors de la création du ticket.",
          ephemeral: true,
        });
      }
    }
  } else if (interaction.customId === "note_menu") {
    const roleId = "1365075334281564270"; // ID du rôle autorisé
    const logChannelId = "1363545565803057384"; // ID du salon où envoyer les notes

    // Vérification du rôle
    if (!interaction.member.roles.cache.has(roleId)) {
        return interaction.reply({
            content: "❌ Vous n'avez pas la permission d'utiliser ce menu.",
            ephemeral: true,
        });
    }

    const selectedValue = interaction.values[0]; // Récupération de la note sélectionnée
    const logChannel = interaction.guild.channels.cache.get(logChannelId);

    if (!logChannel) {
        return interaction.reply({
            content: "❌ Le salon de log est introuvable.",
            ephemeral: true,
        });
    }

    // Demander un commentaire à l'utilisateur
    await interaction.reply({
        content: `✅ Vous avez sélectionné ${selectedValue} étoile(s). Si vous souhaitez ajouter un commentaire, veuillez répondre dans les 15 secondes.`,
        ephemeral: true,
    });

    // Collecter la réponse de l'utilisateur
    const filter = (msg) => msg.author.id === interaction.user.id;
    const collector = interaction.channel.createMessageCollector({ filter, time: 15000 });

    let userComment = null;

    collector.on("collect", (msg) => {
        userComment = msg.content;
        collector.stop(); // Arrêter la collecte dès qu'un message est reçu
    });

    collector.on("end", async () => {
        // Création de l'embed pour le log
        const logEmbed = new EmbedBuilder()
            .setColor("#FFD700")
            .setTitle("Nouvelle note")
            .setDescription(`**Utilisateur :** ${interaction.user}\n**Note :** ${"⭐".repeat(parseInt(selectedValue))}`)
            .setTimestamp();

        if (userComment) {
            logEmbed.addFields({ name: "Commentaire :", value: userComment });
        }

        // Envoi de l'embed dans le salon de log
        await logChannel.send({ embeds: [logEmbed] });

        // Réponse finale à l'utilisateur
        await interaction.followUp({
            content: userComment
                ? `✅ Merci pour votre note de ${selectedValue} étoile(s) avec votre commentaire : "${userComment}".`
                : `✅ Merci pour votre note de ${selectedValue} étoile(s) !`,
            ephemeral: true,
        });
    });
  }
});

client.on("guildMemberAdd", async (member) => {
  const roleId = "1364896103727763501"; // ID du rôle "Membre"

  try {
    // Vérifier si le rôle existe
    const role = member.guild.roles.cache.get(roleId);
    if (!role) {
      console.error(`❌ Le rôle avec l'ID ${roleId} est introuvable.`);
      return;
    }

    // Attribuer le rôle au membre
    await member.roles.add(role);
    console.log(`✅ Le rôle "Membre" a été attribué à ${member.user.tag}.`);
  } catch (error) {
    console.error(`❌ Impossible d'attribuer le rôle "Membre" à ${member.user.tag} :`, error);
  }
});

client.login("MTM1NDUxNDE5NDE1MzYwMzA4Mg.GGbAQW.v-f5PoW-jPjDbYBNwl4dRxx75nqlhJIuZees9s");
