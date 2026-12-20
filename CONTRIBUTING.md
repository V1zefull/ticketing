# Contributing

Install the .NET 10 SDK and run these commands from the repository root.

```sh
dotnet build ticketing.slnx
dotnet test ticketing.slnx --no-build
```

The root `ticketing.slnx` contains the application and its domain tests. Add new projects to this solution so local builds and CI include the same projects.
