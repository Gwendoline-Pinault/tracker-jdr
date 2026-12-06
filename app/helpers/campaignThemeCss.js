const CSS_COLOR_PATTERN = /^(?:#(?:[\da-f]{3}|[\da-f]{4}|[\da-f]{6}|[\da-f]{8})|rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}(?:\s*,\s*(?:\d+(?:\.\d+)?|\.\d+))?\s*\))$/i;
const BACKGROUND_IMAGE_PATTERN = /^\/static\/images\/[a-z\d._-]+\.png$/i;
const ARTICLE_MARGIN_PATTERN = /^\d+(?:\.\d+)?px$/;
const BACKGROUND_POSITIONS = new Set(['center', 'top']);

const getColor = (theme, property) => {
  const value = theme[property];

  if (typeof value !== 'string' || !CSS_COLOR_PATTERN.test(value)) {
    throw new TypeError(`Invalid ${property} in campaign theme.`);
  }

  return value;
};

const getBackgroundImage = (theme) => {
  const value = theme.backgroundImage;

  if (typeof value !== 'string' || !BACKGROUND_IMAGE_PATTERN.test(value)) {
    throw new TypeError('Invalid backgroundImage in campaign theme.');
  }

  return value;
};

const getBackgroundPosition = (theme) => {
  const value = theme.backgroundPosition === undefined ? 'center' : theme.backgroundPosition;

  if (!BACKGROUND_POSITIONS.has(value)) {
    throw new TypeError('Invalid backgroundPosition in campaign theme.');
  }

  return value;
};

const createCampaignThemeCss = (theme) => {
  const articleMarginBottom = theme.articleMarginBottom;

  if (articleMarginBottom !== undefined
    && (typeof articleMarginBottom !== 'string' || !ARTICLE_MARGIN_PATTERN.test(articleMarginBottom))) {
    throw new TypeError('Invalid articleMarginBottom in campaign theme.');
  }

  const rules = [
    `.campaign-surface {
      background-color: ${getColor(theme, 'backgroundColor')};
      color: ${getColor(theme, 'textColor')};
    }`,
        `.campaign-icon {
      background-image: url("${getBackgroundImage(theme)}");
      background-position: ${getBackgroundPosition(theme)};
    }`,
        `.campaign-title {
      background-color: ${getColor(theme, 'titleColor')};
    }`,
        `.campaign-article {
      border-color: ${getColor(theme, 'articleBorderColor')};${articleMarginBottom ? `
      margin-bottom: ${articleMarginBottom};` : ''}
    }`,
        `.campaign-button:hover {
      border-color: ${getColor(theme, 'buttonHoverColor')};
    }`
  ];

  if (theme.lightButtonColor !== undefined) {
    rules.push(`.campaign-light-button {
      background-color: ${getColor(theme, 'lightButtonColor')};
      color: var(--text-dark);
    }

    .campaign-light-button:hover {
      border-color: ${getColor(theme, 'lightButtonHoverColor')};
    }`);
  }

  if (theme.submitColor !== undefined) {
    rules.push(`.campaign-submit {
      background-color: ${getColor(theme, 'submitColor')};
      color: var(--text-light);
      margin-top: 5px;
    }`);
  }

  return `${rules.join('\n\n')}\n`;
};

const createCampaignCardsCss = (campaigns) => campaigns.map((campaign, index) => (
  `.campaign-card-${index} {
    background-image: url("${getBackgroundImage(campaign)}");
    background-position: ${getBackgroundPosition(campaign)};
  }`
)).join('\n\n') + '\n';

module.exports = { createCampaignThemeCss, createCampaignCardsCss };
