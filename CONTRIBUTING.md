# Contributing to json-schema-diff

Thank you for your interest in contributing! This document provides guidelines for contributing to the project.

## Development Setup

1. **Clone the repository**
   ```bash
   git clone https://github.com/ava-avant-iconic/json-schema-diff.git
   cd json-schema-diff
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Run tests**
   ```bash
   npm test
   ```

4. **Run linter**
   ```bash
   npm run lint
   ```

## Making Changes

1. **Create a feature branch**
   ```bash
   git checkout -b feature/your-feature-name
   ```

2. **Make your changes**
   - Write clear, concise code
   - Add tests for new functionality
   - Update documentation as needed

3. **Run tests and linting**
   ```bash
   npm test
   npm run lint
   ```

4. **Commit your changes**
   ```bash
   git add .
   git commit -m "feat: add your feature description"
   ```

## Commit Message Guidelines

Follow conventional commits format:
- `feat:` New feature
- `fix:` Bug fix
- `docs:` Documentation changes
- `test:` Test changes
- `refactor:` Code refactoring
- `chore:` Maintenance tasks

Examples:
```
feat: add support for YAML schema detection
fix: handle null values in type comparison
docs: update installation instructions
```

## Testing

- Write tests for new features
- Aim for good test coverage
- Test both success and error cases
- Run tests before committing: `npm test`

## Code Style

- Use 2-space indentation
- Single quotes for strings
- Semicolons required
- Follow ESLint rules

## Pull Requests

1. **Push your branch**
   ```bash
   git push origin feature/your-feature-name
   ```

2. **Create a Pull Request** on GitHub
   - Describe your changes
   - Reference related issues
   - Include screenshots if applicable

3. **Wait for review**
   - Address review feedback
   - Keep the PR focused and small

## Breaking Changes

When introducing breaking changes:
- Update the version number (semver major version)
- Update CHANGELOG.md (if present)
- Document the breaking change in README
- Consider deprecation periods

## Questions?

Feel free to open an issue with the `question` label for questions about the project.

## License

By contributing, you agree that your contributions will be licensed under the MIT License.
