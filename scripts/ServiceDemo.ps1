[CmdletBinding()]
param(
  [Parameter(Mandatory)]
  [ValidateSet('Setup', 'Start', 'Stop', 'Status')]
  [string]$Action,

  [Parameter(Mandatory)]
  [ValidateSet('HTTP', 'TCP', 'Both')]
  [string]$Service
)

$ErrorActionPreference = 'Stop'

$definitions = @{
  HTTP = @{
    Name = 'persista-local-http-test'
    Port = 4000
    Command = "require('node:http').createServer((req,res)=>{res.writeHead(200,{'content-type':'text/plain'});res.end('Persista SecureOps HTTP test service UP')}).listen(4000,'0.0.0.0')"
  }
  TCP = @{
    Name = 'persista-local-tcp-test'
    Port = 4001
    Command = "require('node:net').createServer(socket=>socket.on('data',data=>socket.write(data))).listen(4001,'0.0.0.0')"
  }
}

function Get-SelectedServices {
  if ($Service -eq 'Both') {
    return @('HTTP', 'TCP')
  }

  return @($Service)
}

function Get-DemoContainer($Definition) {
  $existing = & docker container ls --all `
    --filter "name=^/$($Definition.Name)$" --format '{{.Names}}'
  if ($LASTEXITCODE -ne 0) {
    throw 'Could not query Docker containers.'
  }
  if ($existing -notcontains $Definition.Name) {
    return $null
  }

  $raw = & docker inspect $Definition.Name
  if ($LASTEXITCODE -ne 0) {
    throw "Could not inspect the $($Definition.Name) container."
  }

  $container = @($raw | ConvertFrom-Json)[0]
  $portKey = "$($Definition.Port)/tcp"
  $bindingProperty = $container.HostConfig.PortBindings.PSObject.Properties[$portKey]
  $binding = if ($bindingProperty) { $bindingProperty.Value[0] } else { $null }

  if ($container.Config.Image -ne 'node:24-alpine' -or
      !$binding -or $binding.HostIp -ne '127.0.0.1' -or
      $binding.HostPort -ne [string]$Definition.Port) {
    throw "Container '$($Definition.Name)' exists but does not match the loopback-only demo configuration."
  }

  return $container
}

& docker info --format '{{.ServerVersion}}' *> $null
if ($LASTEXITCODE -ne 0) {
  throw 'Docker Desktop is not running.'
}

foreach ($key in (Get-SelectedServices)) {
  $definition = $definitions[$key]
  $container = Get-DemoContainer $definition

  if ($Action -eq 'Status') {
    if ($container) {
      Write-Output ("{0}: {1} (127.0.0.1:{2})" -f $key, $container.State.Status, $definition.Port)
    } else {
      Write-Output ("{0}: not set up (127.0.0.1:{1})" -f $key, $definition.Port)
    }
    continue
  }

  if ($Action -eq 'Setup' -or $Action -eq 'Start') {
    if (!$container) {
      & docker run --detach --name $definition.Name `
        --label 'com.persista.secureops.demo=true' `
        --restart unless-stopped `
        --publish ("127.0.0.1:{0}:{0}" -f $definition.Port) `
        node:24-alpine node -e $definition.Command
      if ($LASTEXITCODE -ne 0) {
        throw "Could not create the $key demo service container."
      }
    } elseif ($container.State.Status -ne 'running') {
      & docker start $definition.Name
      if ($LASTEXITCODE -ne 0) {
        throw "Could not start the $key demo service container."
      }
    }

    Write-Output ("{0} demo service is running on 127.0.0.1:{1}." -f $key, $definition.Port)
    continue
  }

  if (!$container) {
    throw "The $key demo container does not exist. Run this script with -Action Setup first."
  }

  if ($container.State.Status -eq 'running') {
    & docker stop --timeout 5 $definition.Name
    if ($LASTEXITCODE -ne 0) {
      throw "Could not stop the $key demo service."
    }
  }
  Write-Output "$key demo service is stopped."
}
